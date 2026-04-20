export const ensureHtml = (link: string | undefined) => {
    if (!link) return link;
    if (link === '/' || link === '/index' || link === '/index.html') return '/';
    if (link.startsWith('http') || link.startsWith('#')) return link;
    return link.replace('.html', '');
};
