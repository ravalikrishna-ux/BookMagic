# BookMagic — Personalized AI Storybooks & Family Keepsakes

BookMagic brings together personalized children's adventure books, family origin stories (*The Story of Us*), and magical newborn/child portraits (*Little Dreamers Studio*) into one cohesive heirloom publishing web app powered by **Next.js** and **Google Gemini AI**.

## Features

- **Adventure Storybook Studio**: Enter a child's name and age (1–8), upload an optional photo to turn into illustrated character art, choose from 6 adventure themes (`Travel`, `Cooking`, `Bedtime`, `Social Skills`, `Space Explorer`, `Enchanted Forest`), learning goals (`Skill`, `Knowledge`, `Fun`), occasions, illustration styles, page count (4/6/8), and a personal handwritten dedication.
- **The Story of Us (Family Origin Book)**: Guided 4-step family memory builder capturing parents, children, pets, how you met, shared hobbies, milestones, family values, and tone (`Sentimental`, `Funny`, `Adventurous`, `Poetic`).
- **Little Dreamers Portrait Studio**: Upload a baby or child photo and transform it into 6 studio portrait themes (`Whimsical Fairy`, `Moonbeam Voyager`, `Woodland Nest`, `Tiny Cape Hero`, `Storybook Crown`, `Heirloom Classic`) with side-by-side comparison, PNG download, and one-click transfer into a new storybook.
- **Interactive Spread Reader**: Two-page heirloom book reader with live page/dedication text editing, per-page illustration redraw, Web Speech read-aloud narration, keyboard navigation, IndexedDB local bookshelf storage, and a dedicated print/PDF booklet stylesheet.
- **Instant Magic Preview Mode**: Works immediately even before an API key is configured, and upgrades automatically to live `gemini-3.5-flash-lite` + `gemini-nano-banana-2.1` (with automatic Gemini 3.1 Flash Image fallback) once `GEMINI_API_KEY` is added.

- **Lulu Direct & Print API Print Studio**: Export print-ready `interior.pdf` (single pages with `0.125"` full bleed, no crop marks) and `cover.pdf` (wraparound Back + Spine + Front spread) meeting Lulu's exact minimum page counts (4p Saddle Stitch in multiples of 4, 24p Hardcover Casewrap / Linen Dust Jacket, 32p Paperback Perfect Bound), plus live cost calculations and Print-Job submission via the Lulu Print API.

## Getting Started Locally

```bash
npm install
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local (optional — Preview Mode works without it)
# Optional: Add LULU_CLIENT_KEY, LULU_CLIENT_SECRET, LULU_USE_SANDBOX=true for live Lulu Print API quotes & orders
npm run dev
```

Open `http://localhost:3000`.

## Lulu Direct Print Requirements

Open any book in the reader and click **Print with Lulu** to configure trim size (`8.5×8.5"` Square, `7.5×7.5"` Small Square, `8.5×11"` US Letter, `9×7"` Small Landscape), binding, paper quality, and cover finish:

- **Hardcover Casewrap (`CW`) & Linen Dust Jacket (`DJ`)**: Minimum **24 pages** (multiples of 2).
- **Paperback Saddle Stitch (`SS`)**: Minimum **4 pages**, max 48 pages (**multiples of 4**).
- **Paperback Perfect Bound (`PB`)**: Minimum **32 pages** (multiples of 2).
- **Automatic Compliance**: If a story has fewer natural pages than the selected binding minimum, BookMagic automatically adds illustrated keepsake pages (*My Favorite Memory*, *Reading Log*, *Draw Your Own Adventure*) so your exported PDFs pass Lulu preflight without error.
- **No ISBN Required**: Personal orders and Lulu Direct / Print API fulfillment do not require an ISBN.

## Deploying to Vercel

1. Import `ravalikrishna-ux/BookMagic` at [vercel.com/new](https://vercel.com/new).
2. Add `GEMINI_API_KEY` (from [Google AI Studio](https://aistudio.google.com/apikey)) in **Project Settings → Environment Variables**.
3. *(Optional)* Add `LULU_CLIENT_KEY`, `LULU_CLIENT_SECRET`, and `LULU_USE_SANDBOX=true` (from [developers.sandbox.lulu.com](https://developers.sandbox.lulu.com/)) to enable live Lulu Print API cost quotes, `/cover-dimensions/`, and automated Print-Job submission.
4. Deploy — Next.js App Router API routes (`/api/health`, `/api/generate-story`, `/api/generate-image`, `/api/lulu/*`) run securely as Vercel Serverless Functions so your credentials are never exposed to the browser.

