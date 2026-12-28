// Public address of the site, used for the canonical link and the share image. On Vercel it is the project's production
// domain; set NEXT_PUBLIC_SITE_URL to override it.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (host ? `https://${host}` : 'http://localhost:3000')).replace(/\/+$/, '');
