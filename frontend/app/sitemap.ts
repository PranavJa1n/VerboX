import type { MetadataRoute } from 'next';
import { navigation } from './docs/library';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://verbox.akshatcodes.me';
  const now = new Date();

  return [
    ...navigation.map(({ href }) => ({
      url: baseUrl + href,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
    {
      url: `${baseUrl}/`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/pricing`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    ...['/privacy', '/terms'].map((path) => ({
      url: baseUrl + path,
      lastModified: now,
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];
}
