# CMS to Web Synchronization Guide

## How Changes Flow from CMS to Web

### Architecture Overview

Your system uses a webhook-based synchronization mechanism:

```
CMS (Payload) → Webhook → Web API → Data Fetch → UI Update
```

### Current Configuration

**CMS Side (`cms/.env`):**
- `WEB_APP_URL=http://localhost:4321` - Points to web dev server
- `WEBHOOK_SECRET=publish-webhook-2026-secure-key` - Secret for webhook authentication
- Port: 3001 (CMS runs on this port)

**Web Side (`web/.env`):**
- `PAYLOAD_URL=http://localhost:3000` - Points to CMS API
- `WEBHOOK_SECRET=publish-webhook-2026-secure-key` - Must match CMS secret
- `REBUILD_MODE=batch` - Can be 'immediate' or 'batch'
- Port: 4321 (Web dev server runs on this port)

### How It Works

1. **When you make changes in CMS:**
   - The `triggerRebuildHook` is triggered after you create/update/publish a document
   - It only triggers for **published** documents (not drafts)
   - Collections with webhook: Pages, Media, Team, Navigations, Services, Insights, CaseStudies, Testimonials, SiteConfig

2. **CMS sends webhook:**
   - POST request to `http://localhost:4322/api/rebuild`
   - Includes collection name, event type, document ID
   - Signed with WEBHOOK_SECRET for security

3. **Web receives webhook:**
   - Verifies the signature
   - Queues the rebuild request
   - In batch mode: waits for batch interval (default 30 minutes)
   - In immediate mode: triggers rebuild immediately

4. **Web fetches updated data:**
   - During development: fetches directly from CMS (no caching)
   - During production: uses cached data (5-minute TTL)

### Important Notes

#### Draft vs Published
- **Draft changes do NOT trigger webhooks**
- Only **published** changes trigger synchronization
- In CMS admin, click the "Publish" button to make changes live

#### Static vs Dynamic Mode
- **Development:** Run `npm run dev` in web folder - uses SSR, changes appear immediately
- **Production:** Uses static generation - requires rebuild after changes

#### Caching
- **Development:** Caching is disabled - you see changes immediately
- **Production:** 5-minute cache to reduce API calls

### Testing the Flow

1. **Start both servers:**
   ```bash
   # Terminal 1 - CMS
   cd cms
   npm run dev
   
   # Terminal 2 - Web
   cd web
   npm run dev
   ```

2. **Make a change in CMS:**
   - Go to http://localhost:3000/admin
   - Edit any collection (e.g., SiteConfig)
   - **Important:** Click the "Publish" button (not just Save)

3. **Check if webhook was triggered:**
   - Look at CMS terminal logs for "🌐 [collection] published - web rebuild queued"
   - Check web terminal logs for "📡 Webhook received"

4. **Verify on web:**
   - Refresh http://localhost:4321
   - Changes should appear immediately in development mode

### Troubleshooting

**Changes not appearing:**
1. Check if document is **published** (not draft)
2. Check CMS terminal for webhook logs
3. Check web terminal for webhook received logs
4. Verify ports match (CMS .env WEB_APP_URL = web server port)
5. Verify WEBHOOK_SECRET matches in both .env files

**Webhook not triggered:**
1. Check CMS is running on correct port
2. Check WEB_APP_URL in CMS .env
3. Check WEBHOOK_SECRET in both .env files
4. Check if collection has triggerRebuildHook attached

**Port conflicts:**
- CMS defaults to port 3000, uses 3001 if 3000 is busy
- Web defaults to port 4321, uses 4322 if 4321 is busy
- Update CMS .env WEB_APP_URL to match actual web port

### Files Modified for This Fix

1. `web/src/lib/payload.ts` - Disabled caching during development
2. `cms/.env` - Updated WEB_APP_URL to port 4322
3. `cms/fix-webhook-config.ps1` - Script to fix webhook configuration

### For Production Deployment

1. Set `BUILD_HOOK_URL` in web .env to your hosting provider's build webhook:
   - Vercel: https://api.vercel.com/v1/integrations/deploy/...
   - Netlify: https://api.netlify.com/build_hooks/...

2. Set `REBUILD_MODE=immediate` for instant rebuilds or `batch` for batching

3. Ensure WEBHOOK_SECRET is set to a secure random string in both environments

4. Set `PAYLOAD_URL` to your production CMS URL
