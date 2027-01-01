# Likes, readers and comments

A small service for the blog: one Cloudflare Worker with one D1 database, both on Cloudflare's free plan.
On since 1 January 2027. The site works without it: when the service does not answer, or `api` in `site/src/lib/talk.ts` is empty, the pages carry no heart, no number of readers and no comments.

## Set it up again (done once, for another account)

Run these in `talk/`. They need a free Cloudflare account; the free plan must not ask for a card.

1. `npm install`
2. `npx wrangler login --device --scopes account:read user:read workers_scripts:write d1:write` opens the browser to sign in; there are 5 minutes to approve the code. In "missing scopes" it later lists what was left out on purpose.
3. `npx wrangler d1 create khmer-ai-research-talk` prints a `database_id`. Put it in `wrangler.jsonc`.
4. `npm run deploy` prepares the database and publishes the service. The first time it asks for a name for your `workers.dev` address, which everybody can see.
   Then check the real database, because the tests use a local one: `npx wrangler d1 execute DB --remote --command "SELECT name FROM sqlite_master WHERE type='trigger'"` must list four names (without them every number stays at 0), and the service's address must open in the browser and show `{}`.
5. Put the address it prints (`https://….workers.dev`, without a slash at the end) and today's date in `LIVE` in `site/src/lib/talk.ts`, and push.

## Read the comments

Nothing appears on the site before you have let it through, and nobody sends you a message when one arrives. Look every few days.

On a phone or a computer, open `/review` at the address of the service and sign in with the password. A device stays signed in for 30 days.

- Set the password, or a new one: `npm run password` in `talk/`. A new one signs out every device, so use it when a phone is lost.
- The address is not secret, the password is, so choose one that nobody can guess. The limit on tries only slows guessing: Cloudflare counts roughly, and on 2027-01-01 a program that opened a new connection for each try got 83 of 120 wrong passwords looked at. An exact count would have to store network addresses, or let a stranger lock you out.
- Cloudflare keeps a random key and a fingerprint of the password, never the password (`src/review.js`, `password.mjs`). Without a password the page stays shut.

Without the page, on this computer:

    npm run comments
    npm run comments -- shown

If it says that you are not signed in, run the line of step 2 above again.
The first goes through the waiting comments: show, delete or later. The second goes through those on the site, to hide or delete one again.

## A new article

Add its name to `pages.json` and run `npm run deploy`, before the site is pushed. The site does not build when an article is missing there.

## What is stored, and what the numbers mean

- A reader: the page was in view for 30 seconds and was scrolled. One browser counts once for each article; English and Khmer count together.
- For hearts and readers: the article, a random number made by the browser for that article, and the day. For comments: the name, the words and the time.
- The network address is used to stop floods (the limits are in `wrangler.jsonc`) and is not stored. For the same reason the request logs of Cloudflare are switched off in `wrangler.jsonc`; keep them off. Somebody who wants to cheat can still raise a number, so the numbers are a sign of interest and not a measurement.
- At the daily limits of the free plan the service stops answering until 07:00 in Phnom Penh, and the pages look as if it did not exist.

The About page tells readers the same (`about.talk` in `site/src/lib/strings.ts`). Change both together.

## Test

`npm test` starts the service on this computer with an empty database and needs no account.
To see it in the pages, start `npx wrangler dev --var ORIGINS:http://localhost:4330` here, build the site with `TALK_API=http://localhost:8787`, and open the preview. Do not publish that build.
