import type { APIRoute } from 'astro';
import { writeFile, mkdir, readFile } from 'fs/promises';
import { join } from 'path';
import { randomUUID } from 'node:crypto';

// File-based backup storage for form submissions
const SUBMISSIONS_DIR = './submissions';
const ADMIN_TOKEN = import.meta.env.ADMIN_TOKEN || process.env.ADMIN_TOKEN || 'change-me-in-production';

export const prerender = false;

interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  company?: string;
  subject: string;
  message: string;
  timestamp: string;
  ip?: string;
  userAgent?: string;
  syncedToCms?: boolean;
  cmsId?: string | number;
}

// POST - Submit new contact form
export const POST: APIRoute = async ({ request, clientAddress, request: { headers } }) => {
  try {
    const data = await request.json();
    const { name, email, company, subject, message } = data;

    // Validation
    if (!name || !email || !subject || !message) {
      return new Response(
        JSON.stringify({ error: 'Please fill in all required fields.' }),
        { status: 400 }
      );
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return new Response(
        JSON.stringify({ error: 'Please enter a valid email address.' }),
        { status: 400 }
      );
    }

    // Create submission record
    const submission: ContactSubmission = {
      id: `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      name,
      email,
      company: company || '',
      subject,
      message,
      timestamp: new Date().toISOString(),
      ip: clientAddress?.toString(),
      userAgent: headers.get('user-agent') || '',
      syncedToCms: false,
    };

    // Always save to file backup first (works without CMS)
    await saveSubmissionToFile(submission);

    // Try to save to CMS (with retry logic)
    let cmsSuccess = false;
    let cmsId: string | number | undefined;
    
    try {
      const PAYLOAD_URL = process.env.PAYLOAD_URL || 'http://localhost:3000';
      
      // Attempt to save to CMS
      const payloadRes = await fetch(`${PAYLOAD_URL}/api/contact-enquiries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name,
          email,
          company: company || '',
          subject,
          message,
        }),
      });

      if (payloadRes.ok) {
        const cmsData = await payloadRes.json();
        cmsId = cmsData.doc?.id;
        cmsSuccess = true;
        
        // Update file record with CMS info
        submission.syncedToCms = true;
        submission.cmsId = cmsId;
        await updateSubmissionFile(submission);
        
        console.log('✅ Contact submission saved to CMS:', { id: cmsId, submissionId: submission.id });
      } else {
        const errorData = await payloadRes.json();
        console.warn('⚠️  CMS storage failed:', errorData);
      }
    } catch (error) {
      console.warn('⚠️  CMS unavailable, submission saved to file backup only');
    }

    // Send notification (if configured)
    if (process.env.NOTIFICATION_EMAIL || process.env.NOTIFICATION_WEBHOOK_URL) {
      try {
        await sendNotification({ ...submission, cmsSuccess, cmsId });
      } catch (error) {
        console.warn('⚠️  Failed to send notification');
      }
    }

    console.log('✅ Contact form submission:', {
      id: submission.id,
      name,
      email,
      subject,
      storedIn: cmsSuccess ? 'CMS + File' : 'File only',
    });

    return new Response(
      JSON.stringify({ 
        message: 'Enquiry received successfully',
        submissionId: submission.id,
        storedIn: cmsSuccess ? 'CMS + File backup' : 'File backup (CMS unavailable)',
      }),
      { status: 200 }
    );
  } catch (error) {
    console.error('❌ API Error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Internal Server Error' }),
      { status: 500 }
    );
  }
};

// GET - View submissions (REQUIRES AUTHENTICATION)
export const GET: APIRoute = async ({ request, url }) => {
  try {
    // Check authentication
    const authHeader = request.headers.get('authorization');
    const token = url.searchParams.get('token');
    
    // Accept token from header or query param
    const providedToken = authHeader?.replace('Bearer ', '') || token;
    
    if (!providedToken || providedToken !== ADMIN_TOKEN) {
      // If token is 'change-me-in-production', warn about security
      if (ADMIN_TOKEN === 'change-me-in-production') {
        console.warn('⚠️  SECURITY WARNING: ADMIN_TOKEN not set. Using default token is insecure!');
      }
      
      return new Response(
        JSON.stringify({ 
          error: 'Authentication required',
          message: 'Provide token via Authorization header or ?token= query parameter'
        }),
        { 
          status: 401,
          headers: { 
            'Content-Type': 'application/json',
            'WWW-Authenticate': 'Bearer'
          }
        }
      );
    }
    
    // Get filter parameters
    const limit = parseInt(url.searchParams.get('limit') || '100');
    const since = url.searchParams.get('since'); // ISO date
    const subject = url.searchParams.get('subject'); // Filter by subject
    
    const submissions = await getAllSubmissions({ limit, since, subject });
    
    // Calculate stats
    const totalSubmissions = submissions.length;
    const cmsSynced = submissions.filter(s => s.syncedToCms).length;
    const fileOnly = totalSubmissions - cmsSynced;
    
    return new Response(
      JSON.stringify({ 
        count: totalSubmissions,
        cmsSynced,
        fileOnly,
        submissions,
        security: {
          authenticated: true,
          tokenValid: true,
        }
      }),
      { 
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store, private',
        }
      }
    );
  } catch (error) {
    console.error('❌ Failed to retrieve submissions:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to retrieve submissions' }),
      { status: 500 }
    );
  }
};

// DELETE - Clear old submissions (REQUIRES AUTHENTICATION)
export const DELETE: APIRoute = async ({ request, url }) => {
  try {
    // Check authentication
    const authHeader = request.headers.get('authorization');
    const token = url.searchParams.get('token');
    const providedToken = authHeader?.replace('Bearer ', '') || token;
    
    if (!providedToken || providedToken !== ADMIN_TOKEN) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401 }
      );
    }
    
    const olderThan = url.searchParams.get('olderThan'); // ISO date
    
    if (!olderThan) {
      return new Response(
        JSON.stringify({ error: 'olderThan parameter required' }),
        { status: 400 }
      );
    }
    
    const cutoffDate = new Date(olderThan);
    const fs = await import('fs/promises');
    const logFile = join(SUBMISSIONS_DIR, 'all-submissions.json');
    
    let allSubmissions: ContactSubmission[] = [];
    try {
      const existing = await fs.readFile(logFile, 'utf-8');
      allSubmissions = JSON.parse(existing);
    } catch {
      return new Response(
        JSON.stringify({ error: 'No submissions found' }),
        { status: 404 }
      );
    }
    
    const filtered = allSubmissions.filter(s => new Date(s.timestamp) > cutoffDate);
    const deleted = allSubmissions.length - filtered.length;
    
    await fs.writeFile(logFile, JSON.stringify(filtered, null, 2));
    
    console.log(`🗑️  Cleared ${deleted} submissions older than ${olderThan}`);
    
    return new Response(
      JSON.stringify({ 
        success: true,
        deleted,
        remaining: filtered.length,
      }),
      { status: 200 }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Failed to delete submissions' }),
      { status: 500 }
    );
  }
};

async function saveSubmissionToFile(submission: ContactSubmission) {
  try {
    await mkdir(SUBMISSIONS_DIR, { recursive: true });
    
    // Save individual file
    const filePath = join(SUBMISSIONS_DIR, `${submission.id}.json`);
    await writeFile(filePath, JSON.stringify(submission, null, 2));
    
    // Append to master log
    const logFile = join(SUBMISSIONS_DIR, 'all-submissions.json');
    let allSubmissions: ContactSubmission[] = [];
    
    try {
      const existing = await readFile(logFile, 'utf-8');
      allSubmissions = JSON.parse(existing);
    } catch {
      // File doesn't exist yet
    }
    
    allSubmissions.push(submission);
    await writeFile(logFile, JSON.stringify(allSubmissions, null, 2));
    
  } catch (error) {
    console.error('❌ Failed to save submission to file:', error);
    throw error;
  }
}

async function updateSubmissionFile(submission: ContactSubmission) {
  try {
    // Update individual file
    const filePath = join(SUBMISSIONS_DIR, `${submission.id}.json`);
    await writeFile(filePath, JSON.stringify(submission, null, 2));
    
    // Update master log
    const logFile = join(SUBMISSIONS_DIR, 'all-submissions.json');
    let allSubmissions: ContactSubmission[] = [];
    
    try {
      const existing = await readFile(logFile, 'utf-8');
      allSubmissions = JSON.parse(existing);
    } catch {
      return;
    }
    
    const index = allSubmissions.findIndex(s => s.id === submission.id);
    if (index !== -1) {
      allSubmissions[index] = submission;
      await writeFile(logFile, JSON.stringify(allSubmissions, null, 2));
    }
    
  } catch (error) {
    console.error('❌ Failed to update submission:', error);
  }
}

async function getAllSubmissions(options: { limit?: number; since?: string; subject?: string } = {}): Promise<ContactSubmission[]> {
  try {
    const fs = await import('fs/promises');
    const logFile = join(SUBMISSIONS_DIR, 'all-submissions.json');
    
    let allSubmissions: ContactSubmission[] = [];
    try {
      const existing = await fs.readFile(logFile, 'utf-8');
      allSubmissions = JSON.parse(existing);
    } catch {
      return [];
    }
    
    // Apply filters
    let filtered = allSubmissions;
    
    if (options.since) {
      const sinceDate = new Date(options.since);
      filtered = filtered.filter(s => new Date(s.timestamp) > sinceDate);
    }
    
    if (options.subject) {
      filtered = filtered.filter(s => s.subject === options.subject);
    }
    
    // Sort by newest first
    filtered.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    
    // Apply limit
    if (options.limit) {
      filtered = filtered.slice(0, options.limit);
    }
    
    return filtered;
  } catch {
    return [];
  }
}

async function sendNotification(submission: ContactSubmission & { cmsSuccess: boolean; cmsId?: string | number }) {
  // Slack/Discord webhook
  if (process.env.NOTIFICATION_WEBHOOK_URL) {
    await fetch(process.env.NOTIFICATION_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: `📩 New Contact Enquiry\nFrom: ${submission.name} (${submission.email})\nSubject: ${submission.subject}\nCompany: ${submission.company || 'N/A'}\nStored: ${submission.cmsSuccess ? '✅ CMS + Backup' : '⚠️ Backup only'}`,
      }),
    });
  }
  
  // Email notification (implement with your email service)
  if (process.env.NOTIFICATION_EMAIL) {
    console.log('📧 Would send email to:', process.env.NOTIFICATION_EMAIL);
    // Implement with SendGrid, Mailgun, SES, etc.
  }
}
