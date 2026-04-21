// @ts-ignore
export const PAYLOAD_URL = (import.meta.env?.PAYLOAD_URL) || (typeof process !== 'undefined' ? process.env.PAYLOAD_URL : null) || 'http://localhost:3000';

// Cache for build-time fetching (prevents duplicate API calls during build)
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function fetchFromPayload(path: string, options: { cache?: boolean; signal?: AbortSignal } = {}) {
    const cacheKey = path;
    const cached = cache.get(cacheKey);
    
    // Disable caching during development to see changes immediately
    const isDev = import.meta.env.DEV;
    
    // Return cached data if available and not expired (only in production)
    if (!isDev && options.cache !== false && cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
        return cached.data;
    }
    
    const url = `${PAYLOAD_URL}/api/${path}`;
    
    try {
        const res = await fetch(url, {
            signal: options.signal ?? AbortSignal.timeout(30000),
        });

        if (!res.ok) {
            throw new Error(`Failed to fetch from Payload: ${res.statusText}`);
        }
        
        const data = await res.json();
        
        // Cache successful responses (only in production)
        if (!isDev && options.cache !== false) {
            cache.set(cacheKey, { data, timestamp: Date.now() });
        }
        
        return data;
    } catch (error) {
        // Always log so errors are visible during build / getStaticPaths
        console.warn(`CMS fetch failed [${url}]:`, error instanceof Error ? error.message : error);
        return null;
    }
}

export async function getServices() {
    const data = await fetchFromPayload('services?limit=1000', { cache: true });
    return data?.docs || [];
}

export async function getInsights() {
    const data = await fetchFromPayload('insights?limit=1000', { cache: true });
    return data?.docs || [];
}

export async function getCaseStudies() {
    const data = await fetchFromPayload('case-studies?limit=1000', { cache: true });
    return data?.docs || [];
}

export async function getTeam() {
    const data = await fetchFromPayload('team?limit=1000', { cache: true });
    return data?.docs || [];
}

export async function getTestimonials() {
    const data = await fetchFromPayload('testimonials?limit=1000', { cache: true });
    return data?.docs || [];
}

export async function getPages() {
    // Payload v3 with versions.drafts: true automatically returns only published
    // documents for unauthenticated requests (via its internal version-based filter).
    // Do NOT add where[_status][equals]=published — that queries the working-copy
    // table which always holds the draft, producing 0 results.
    const data = await fetchFromPayload('pages?limit=1000', { cache: false });
    return data?.docs || [];
}

export async function getPageBySlug(slug: string) {
    const data = await fetchFromPayload(`pages?where[slug][equals]=${slug}&limit=1`, { cache: true });
    return data?.docs[0] || null;
}

export async function getNavigations() {
    const data = await fetchFromPayload('navigations?limit=10', { cache: true });
    return data?.docs || [];
}

export async function getNavigationByLocation(location: string, signal?: AbortSignal) {
    const data = await fetchFromPayload(`navigations?where[location][equals]=${location}&limit=1`, { cache: true, signal });
    return data?.docs[0] || null;
}

export async function getSiteConfig() {
    const data = await fetchFromPayload('site-config?limit=1', { cache: true });
    return data?.docs[0] || null;
}

