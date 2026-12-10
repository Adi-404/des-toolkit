import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site-url';

/**
 * Public, indexable surfaces. Authenticated routes (settings, user data) and
 * the auth-flow catch-alls (sign-in, sign-up) are intentionally omitted.
 */
const ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }[] = [
    { path: '/',                   priority: 1.0, changeFrequency: 'weekly'  },
    { path: '/sources',            priority: 0.9, changeFrequency: 'monthly' },
    { path: '/library',            priority: 0.8, changeFrequency: 'weekly'  },
    { path: '/fonts',              priority: 0.8, changeFrequency: 'weekly'  },
];

export default function sitemap(): MetadataRoute.Sitemap {
    const lastModified = new Date();
    return ROUTES.map(({ path, priority, changeFrequency }) => ({
        url: `${SITE_URL}${path}`,
        lastModified,
        changeFrequency,
        priority,
    }));
}
