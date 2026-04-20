#!/usr/bin/env node

/**
 * Sync Submissions to CMS
 * 
 * This script finds contact form submissions that weren't synced to CMS
 * (because CMS was unavailable) and uploads them now.
 * 
 * Run periodically via cron or as a one-off when CMS comes back online.
 * 
 * Usage: node scripts/sync-submissions.js
 */

import { readFile, writeFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');
const submissionsDir = join(rootDir, 'submissions');
const logFile = join(submissionsDir, 'all-submissions.json');

// Load environment variables
dotenv.config({ path: join(rootDir, '.env') });

interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  company?: string;
  subject: string;
  message: string;
  timestamp: string;
  syncedToCms?: boolean;
  cmsId?: string | number;
}

async function syncSubmissions() {
  console.log('🔄 Starting submission sync to CMS...\n');
  
  const PAYLOAD_URL = process.env.PAYLOAD_URL || 'http://localhost:3000';
  
  // Read all submissions
  let allSubmissions: ContactSubmission[] = [];
  try {
    const existing = await readFile(logFile, 'utf-8');
    allSubmissions = JSON.parse(existing);
  } catch (error) {
    console.log('📁 No submissions file found. Nothing to sync.');
    return;
  }
  
  // Find unsynced submissions
  const unsynced = allSubmissions.filter(s => !s.syncedToCms);
  
  if (unsynced.length === 0) {
    console.log('✅ All submissions are already synced to CMS!');
    return;
  }
  
  console.log(`📋 Found ${unsynced.length} unsynced submission(s)\n`);
  
  let syncedCount = 0;
  let failedCount = 0;
  
  for (const submission of unsynced) {
    try {
      console.log(`⏳ Syncing: ${submission.name} (${submission.email})`);
      
      // Try to save to CMS
      const payloadRes = await fetch(`${PAYLOAD_URL}/api/contact-enquiries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: submission.name,
          email: submission.email,
          company: submission.company || '',
          subject: submission.subject,
          message: submission.message,
        }),
      });
      
      if (payloadRes.ok) {
        const cmsData = await payloadRes.json();
        const cmsId = cmsData.doc?.id;
        
        // Update submission record
        submission.syncedToCms = true;
        submission.cmsId = cmsId;
        syncedCount++;
        
        console.log(`✅ Synced to CMS (ID: ${cmsId})`);
      } else {
        const errorData = await payloadRes.json();
        console.warn(`⚠️  CMS rejected: ${errorData.message || 'Unknown error'}`);
        failedCount++;
      }
    } catch (error) {
      console.error(`❌ Failed to sync: ${error instanceof Error ? error.message : error}`);
      failedCount++;
    }
    
    // Small delay to avoid overwhelming CMS
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  // Update submissions file with sync status
  await writeFile(logFile, JSON.stringify(allSubmissions, null, 2));
  
  console.log('\n' + '='.repeat(50));
  console.log('📊 Sync Summary:');
  console.log(`  Total unsynced: ${unsynced.length}`);
  console.log(`  ✅ Synced: ${syncedCount}`);
  console.log(`  ❌ Failed: ${failedCount}`);
  console.log('='.repeat(50));
  
  if (syncedCount > 0) {
    console.log('\n💾 Updated submissions file with sync status');
  }
}

// Run the sync
syncSubmissions().catch(error => {
  console.error('❌ Sync failed:', error);
  process.exit(1);
});
