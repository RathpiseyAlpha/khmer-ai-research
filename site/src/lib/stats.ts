/**
 * Visits are counted by Cloudflare Web Analytics: free, without cookies, and read at dash.cloudflare.com under Web Analytics.
 * The token only says which site a visit belongs to. It is no secret: it stands in every page.
 * To switch the counting off, empty it: the pages then carry no script and the About page no longer mentions it.
 */
const LIVE = '0e2e01fae40048bfb9bf9c2c42fa8b74';
/** STATS_TOKEN lets a build on this computer try another token. */
export const STATS = process.env.STATS_TOKEN ?? LIVE;
if (STATS && !/^[0-9a-f]{32}$/.test(STATS)) throw new Error('lib/stats.ts needs the token of Cloudflare Web Analytics: 32 letters and digits');
