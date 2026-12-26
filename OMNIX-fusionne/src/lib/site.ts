const configured = process.env.NEXT_PUBLIC_SITE_URL || 'https://unie.space';
export const SITE_URL = new URL(configured.endsWith('/') ? configured : `${configured}/`);
