# Git Push Commands with Comments
# ========================================

# 1. Check current git status
git status

# 2. Add all changes
git add .

# 3. Commit with descriptive message
git commit -m "feat: improve CMS to web synchronization and page loading performance

- Fix webhook configuration to point to correct web port (4321)
- Configure web for immediate rebuild mode for instant updates
- Switch web to server mode with Node adapter for SSR
- Remove getStaticPaths for dynamic data fetching
- Disable caching during development for fresh data
- Optimize webhook trigger to non-blocking for faster CMS responses
- Add database indexes for Pages collection (slug, status, title, timestamps)
- Add tagline display to Layout for CMS data visibility
- Create webhook test script for comprehensive testing
- Fix TypeScript errors in publishButtonField
- Add descriptions to Pages collection admin config
- Update .gitignore to exclude temporary and runtime files"

# 4. Push to remote repository (current branch: Trustybytes_2026)
git push origin Trustybytes_2026

# ========================================
# Notes:
# - Current branch: Trustybytes_2026
# - The .gitignore has been updated to exclude:
#   - Migration scripts with hardcoded credentials (*.mjs)
#   - One-time setup scripts (PowerShell scripts)
#   - Runtime files (rebuild-log.json, rebuild-queue.json)
#   - Temporary files (*.zip, temporary JSON exports)
# - Environment files (.env) are already ignored
# - Node modules and build outputs are already ignored
