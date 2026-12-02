// Adresse publique du site (liens absolus : e-mails, sitemap, données structurées).
// SITE_URL permet de la changer sans toucher au code.
export const DEFAULT_SITE_URL = "https://sneakly-shop.laurent-vuillaume.ovh";
export const siteUrl = () => (process.env.SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, "");
export const absoluteUrl = (path: string) => `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
