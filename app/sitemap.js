const base = process.env.SITE_URL || 'http://localhost:3000';
export default function sitemap() { return [{ url: base, changeFrequency: 'weekly', priority: 1 }]; }
