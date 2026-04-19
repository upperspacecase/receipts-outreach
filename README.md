# Receipts

Cold emails that cite their source.

Paste a prospect URL and what you sell. This tool reads the page, extracts specific hooks, and writes one cold email per hook — where every hook is backed by a **verbatim quote** from the source. Hooks that can't be grounded in the page text are filtered out before they reach you.

## Why

Most AI outreach tools produce the same slop: "I loved your recent content!" — attached to a company whose blog the model never read. Receipts forces the model to quote the source. If it can't cite, you don't get the hook.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000 and paste your Anthropic API key in the sidebar. The key stays in your browser's localStorage — the server uses it once to call the Anthropic API, then forgets it.

## Deploy

Deploys on Vercel with zero config. No server-side env vars required — it's bring-your-own-key by design.

## Stack

- Next.js 16 (App Router) + React 19
- Tailwind v4
- Anthropic SDK (Claude Sonnet 4.6)
- Cheerio for scraping

## The rule

Every generated hook carries a `quote` field. The API route normalizes it, checks it appears verbatim in the scraped page text, and flags hooks whose quotes can't be found. Ungrounded hooks are hidden from the main view and shown in a collapsed "filtered" section so you can see what the model tried to say — and why it was rejected.
