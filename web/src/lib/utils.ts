/**
 * Normalize URL by removing .html extension and ensuring proper format
 * Converts "page.html" to "/page" and "/page.html" to "/page"
 * Keeps external URLs unchanged
 */
export function normalizeUrl(url: string | null | undefined): string {
  if (!url) return '';
  
  // Don't modify external URLs
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('mailto:') || url.startsWith('tel:')) {
    return url;
  }
  
  // Remove .html extension
  let normalized = url.replace(/\.html$/g, '');
  
  // Ensure URL starts with /
  if (!normalized.startsWith('/')) {
    normalized = '/' + normalized;
  }
  
  return normalized;
}

/**
 * Normalize all URLs in a block object recursively
 */
export function normalizeUrlsInBlock(block: any): any {
  if (!block || typeof block !== 'object') return block;
  
  const normalized = { ...block };
  
  // Common link fields to normalize
  const linkFields = ['link', 'url', 'primaryButtonLink', 'secondaryButtonLink', 'href'];
  linkFields.forEach(field => {
    if (normalized[field] && typeof normalized[field] === 'string') {
      normalized[field] = normalizeUrl(normalized[field]);
    }
  });
  
  // Normalize links in arrays
  const arrayFields = ['cards', 'steps', 'items', 'features'];
  arrayFields.forEach(field => {
    if (Array.isArray(normalized[field])) {
      normalized[field] = normalized[field].map((item: any) => normalizeUrlsInBlock(item));
    }
  });
  
  return normalized;
}
