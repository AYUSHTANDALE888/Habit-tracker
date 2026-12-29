import { useEffect } from 'react';

interface PageMetaOptions {
    title: string;
    description: string;
    noIndex?: boolean;
}

function upsertMeta(selector: string, attrs: Record<string, string>, content: string): void {
    let el = document.querySelector<HTMLMetaElement>(selector);
    if (!el) {
        el = document.createElement('meta');
        for (const [key, val] of Object.entries(attrs)) {
            el.setAttribute(key, val);
        }
        document.head.appendChild(el);
    }
    el.setAttribute('content', content);
}

/**
 * Sets per-route document title, description, robots indexing directive,
 * and Open Graph tags without exposing private user data.
 */
export function usePageMeta({ title, description, noIndex = false }: PageMetaOptions): void {
    useEffect(() => {
        document.title = title;
        upsertMeta('meta[name="description"]', { name: 'description' }, description);
        upsertMeta(
            'meta[name="robots"]',
            { name: 'robots' },
            noIndex ? 'noindex, nofollow' : 'index, follow'
        );
        upsertMeta('meta[property="og:title"]', { property: 'og:title' }, title);
        upsertMeta('meta[property="og:description"]', { property: 'og:description' }, description);
        upsertMeta('meta[property="og:type"]', { property: 'og:type' }, 'website');
    }, [title, description, noIndex]);
}
