// Webhook endpoint for CMS content updates with queue system
// Supports immediate rebuild or batched updates

import { createHmac } from 'node:crypto';

export const prerender = false;

const REBUILD_QUEUE_FILE = './rebuild-queue.json';
const REBUILD_LOG_FILE = './rebuild-log.json';

interface RebuildRequest {
  id: string;
  source: 'webhook' | 'manual' | 'api';
  collection?: string;
  event?: string;
  docId?: string | number;
  mode: 'immediate' | 'batch';
  requestedAt: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  completedAt?: string;
  error?: string;
}

// Read queue from file
async function readQueue(): Promise<RebuildRequest[]> {
  try {
    const fs = await import('fs/promises');
    const data = await fs.readFile(REBUILD_QUEUE_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return [];
  }
}

// Write queue to file
async function writeQueue(queue: RebuildRequest[]) {
  const fs = await import('fs/promises');
  await fs.writeFile(REBUILD_QUEUE_FILE, JSON.stringify(queue, null, 2));
}

// Add to rebuild log
async function logRebuild(request: RebuildRequest) {
  try {
    const fs = await import('fs/promises');
    let log: RebuildRequest[] = [];
    try {
      const data = await fs.readFile(REBUILD_LOG_FILE, 'utf-8');
      log = JSON.parse(data);
    } catch {}
    
    log.unshift(request);
    log = log.slice(0, 100); // Keep last 100 entries
    await fs.writeFile(REBUILD_LOG_FILE, JSON.stringify(log, null, 2));
  } catch (error) {
    console.error('Failed to write rebuild log:', error);
  }
}

export async function POST({ request }) {
  const WEBHOOK_SECRET = import.meta.env.WEBHOOK_SECRET || process.env.WEBHOOK_SECRET;
  const BUILD_HOOK_URL = import.meta.env.BUILD_HOOK_URL || process.env.BUILD_HOOK_URL;
  const REBUILD_MODE = import.meta.env.REBUILD_MODE || process.env.REBUILD_MODE || 'batch'; // 'immediate' or 'batch'
  const BATCH_INTERVAL_MINUTES = parseInt(import.meta.env.BATCH_INTERVAL_MINUTES || process.env.BATCH_INTERVAL_MINUTES || '30');
  
  try {
    const body = await request.text();
    const signature = request.headers.get('x-payload-signature');
    const rebuildMode = request.headers.get('x-rebuild-mode') as 'immediate' | 'batch' || REBUILD_MODE;
    
    // Verify webhook signature (if provided)
    if (WEBHOOK_SECRET && signature) {
      const expectedSignature = createHmac('sha256', WEBHOOK_SECRET)
        .update(body)
        .digest('hex');
      
      if (signature !== expectedSignature) {
        return new Response(
          JSON.stringify({ error: 'Invalid signature' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
    
    const payload = JSON.parse(body);
    
    // Create rebuild request
    const rebuildRequest: RebuildRequest = {
      id: `reb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      source: 'webhook',
      collection: payload.collection,
      event: payload.event,
      docId: payload.doc?.id,
      mode: rebuildMode,
      requestedAt: new Date().toISOString(),
      status: 'pending',
    };
    
    console.log('📡 Webhook received:', {
      id: rebuildRequest.id,
      event: payload.event,
      collection: payload.collection,
      mode: rebuildRequest.mode,
    });
    
    // Add to queue
    const queue = await readQueue();
    queue.push(rebuildRequest);
    await writeQueue(queue);
    
    // Process based on mode
    if (rebuildRequest.mode === 'immediate') {
      // Trigger build immediately
      try {
        rebuildRequest.status = 'processing';
        await writeQueue(queue);
        
        if (BUILD_HOOK_URL) {
          const buildResponse = await fetch(BUILD_HOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: 'payload-cms',
              collection: payload.collection,
              event: payload.event,
              requestId: rebuildRequest.id,
            }),
          });
          
          if (buildResponse.ok) {
            rebuildRequest.status = 'completed';
            rebuildRequest.completedAt = new Date().toISOString();
            console.log('✅ Immediate build triggered successfully');
          } else {
            throw new Error('Build hook failed');
          }
        } else {
          rebuildRequest.status = 'completed';
          rebuildRequest.completedAt = new Date().toISOString();
          console.log('✅ No build hook configured, marked as completed');
        }
      } catch (error) {
        rebuildRequest.status = 'failed';
        rebuildRequest.error = error instanceof Error ? error.message : 'Unknown error';
        console.error('❌ Failed to trigger immediate build:', error);
      }
      
      await writeQueue(queue);
      await logRebuild(rebuildRequest);
      
      return new Response(
        JSON.stringify({ 
          success: true,
          mode: 'immediate',
          status: rebuildRequest.status,
          collection: payload.collection,
          event: payload.event,
          ...(rebuildRequest.status === 'failed' && { error: rebuildRequest.error }),
        }),
        { status: rebuildRequest.status === 'failed' ? 500 : 200, headers: { 'Content-Type': 'application/json' } }
      );
      
    } else {
      // Batch mode - check if we should trigger build
      const now = new Date();
      const lastBuild = queue
        .filter(r => r.status === 'completed' && r.completedAt)
        .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime())[0];
      
      const shouldBuildNow = !lastBuild || 
        (now.getTime() - new Date(lastBuild.completedAt!).getTime()) > (BATCH_INTERVAL_MINUTES * 60 * 1000);
      
      if (shouldBuildNow && BUILD_HOOK_URL) {
        // Process pending builds
        const pendingCount = queue.filter(r => r.status === 'pending').length;
        console.log(`🔄 Batch build: Processing ${pendingCount} pending changes`);
        
        try {
          await fetch(BUILD_HOOK_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              source: 'payload-cms-batch',
              pendingCount,
              collections: [...new Set(queue.filter(r => r.status === 'pending').map(r => r.collection))],
            }),
          });
          
          // Mark all pending as completed
          queue.forEach(r => {
            if (r.status === 'pending') {
              r.status = 'completed';
              r.completedAt = new Date().toISOString();
            }
          });
          await writeQueue(queue);
          
          console.log('✅ Batch build triggered');
        } catch (error) {
          console.error('❌ Failed to trigger batch build:', error);
        }
      } else {
        const nextBuildIn = lastBuild 
          ? Math.ceil((BATCH_INTERVAL_MINUTES * 60 * 1000 - (now.getTime() - new Date(lastBuild.completedAt!).getTime())) / 60000)
          : BATCH_INTERVAL_MINUTES;
        
        console.log(`⏳ Build queued. Next batch build in ~${nextBuildIn} minutes`);
      }
      
      await logRebuild(rebuildRequest);
      
      return new Response(
        JSON.stringify({ 
          success: true,
          mode: 'batch',
          queued: true,
          collection: payload.collection,
          event: payload.event,
          message: 'Change queued for next batch rebuild',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
  } catch (error) {
    console.error('❌ Webhook error:', error);
    return new Response(
      JSON.stringify({ 
        error: 'Invalid webhook payload',
        details: error instanceof Error ? error.message : error
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// Get queue status
export async function GET({ url }) {
  const isAdmin = url.searchParams.get('admin') === 'true';
  const token = url.searchParams.get('token');
  
  // Simple token-based auth for queue access
  const ADMIN_TOKEN = import.meta.env.ADMIN_TOKEN || process.env.ADMIN_TOKEN;
  
  if (isAdmin && token !== ADMIN_TOKEN) {
    return new Response(
      JSON.stringify({ error: 'Authentication required' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }
  
  const queue = await readQueue();
  const pending = queue.filter(r => r.status === 'pending');
  const completed = queue.filter(r => r.status === 'completed').slice(0, 10);
  
  return new Response(
    JSON.stringify({
      queue: isAdmin ? queue : { pending: pending.length, completed: completed.length },
      pendingCount: pending.length,
      lastBuild: completed[0]?.completedAt,
      collections: [...new Set(pending.map(r => r.collection))].filter(Boolean),
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

// Trigger manual rebuild
export async function PATCH({ request }) {
  const ADMIN_TOKEN = import.meta.env.ADMIN_TOKEN || process.env.ADMIN_TOKEN;
  
  try {
    const body = await request.json();
    const { action, token } = body;
    
    // Verify admin token
    if (token !== ADMIN_TOKEN) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const BUILD_HOOK_URL = import.meta.env.BUILD_HOOK_URL || process.env.BUILD_HOOK_URL;
    
    if (action === 'trigger') {
      // Trigger build now
      if (BUILD_HOOK_URL) {
        await fetch(BUILD_HOOK_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source: 'manual-trigger' }),
        });
        
        // Mark all pending as processing
        const queue = await readQueue();
        queue.forEach(r => {
          if (r.status === 'pending') {
            r.status = 'processing';
          }
        });
        await writeQueue(queue);
        
        return new Response(
          JSON.stringify({ success: true, message: 'Build triggered' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      } else {
        return new Response(
          JSON.stringify({ error: 'BUILD_HOOK_URL not configured' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }
    
    if (action === 'clear') {
      // Clear completed from queue
      const queue = await readQueue();
      const cleared = queue.filter(r => r.status !== 'completed').length;
      const newQueue = queue.filter(r => r.status === 'pending' || r.status === 'processing');
      await writeQueue(newQueue);
      
      return new Response(
        JSON.stringify({ success: true, cleared }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
    
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Invalid request' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
