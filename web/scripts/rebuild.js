#!/usr/bin/env node

/**
 * Rebuild Script
 * Triggers production build with optional webhook notification
 */

import { execSync } from 'child_process';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = join(__dirname, '..');

// Load environment variables
dotenv.config({ path: join(rootDir, '.env') });

console.log('🚀 Starting web rebuild...\n');

try {
  // Install dependencies
  console.log('📦 Installing dependencies...');
  execSync('npm ci', { 
    cwd: rootDir, 
    stdio: 'inherit',
    env: { ...process.env, npm_config_loglevel: 'error' }
  });
  
  // Build
  console.log('\n🏗️  Building production site...');
  execSync('npm run build', { 
    cwd: rootDir, 
    stdio: 'inherit' 
  });
  
  console.log('\n✅ Build complete!\n');
  console.log('📁 Output directory:', join(rootDir, 'dist'));
  
  // Trigger deployment webhook if configured
  const deployWebhook = process.env.DEPLOY_WEBHOOK_URL;
  if (deployWebhook) {
    console.log('\n📡 Triggering deployment webhook...');
    try {
      const { execSync } = await import('child_process');
      const curlCmd = `curl -X POST "${deployWebhook}" -H "Content-Type: application/json" -d '{"source":"rebuild-script"}'`;
      execSync(curlCmd, { stdio: 'pipe' });
      console.log('✅ Deployment webhook triggered');
    } catch (error) {
      console.warn('⚠️  Failed to trigger deployment webhook');
    }
  }
  
  console.log('\nNext steps:');
  console.log('  1. Deploy dist/ to your hosting provider');
  console.log('  2. Or run \'npm run preview\' to test locally\n');
  
  process.exit(0);
} catch (error) {
  console.error('\n❌ Build failed:', error.message);
  process.exit(1);
}
