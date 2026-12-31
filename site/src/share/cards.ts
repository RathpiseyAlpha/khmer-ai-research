/** The preview pictures: one for each page that has its own, and `site` for every other page. */
export const CARDS = ['site', 'blog', 'papers', 'catalogue', 'makers', 'list'] as const;
export type Card = typeof CARDS[number];
