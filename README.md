# BookMagic — Personalized AI Storybooks & Family Keepsakes

BookMagic brings together personalized children's adventure books, family origin stories (*The Story of Us*), and magical newborn/child portraits (*Little Dreamers Studio*) into one cohesive heirloom publishing web app powered by **Next.js** and **Google Gemini AI**.

## Features

- **Curated Storybook Storefront**: Browse 14 outcome-led personalized books across *Bedtime & Routines*, *Emotions & Character*, *Facing Fears*, *Better Together* (Mom, Dad, Grandma, Pet), and *Birthdays & Holidays*, with instant Sneak Peek modals, transparent one-time hardcover pricing (\$44.99), verified reviews, and parent FAQs.
- **30-Second 1-Screen Personalizer**: Upload 1 photo + child's name (or 1-tap reuse a saved Child Hero Profile from IndexedDB) to generate a free personalized preview, with art style, verse style, superpowers, and dedication tucked into an optional collapsible *Customize Details* drawer.
- **The Story of Us & Little Dreamers Portraits**: Streamlined 2-step family origin book builder and 6-theme studio portrait generator.
- **Interactive Spread Reader & Publishing Studio**: Two-page heirloom book reader with live cover title/subtitle/kicker editing, custom spine & family press imprint settings, per-page illustration redraw, IndexedDB local bookshelf storage, and dedicated home print/PDF support.
- **Live Website Theme Studio**: Built-in color & palette playground featuring 8 curated editorial themes (including dark mode), mix-and-match surface/accent swatches, WCAG contrast checks, and 1-click `:root` CSS export.
- **Gemini 4 Neon + Face-Consistent Art**: Powered by **`gemini-4-neon`** via the Gemini Interactions API (with automatic fallback to `gemini-4-hydrogen` and `gemini-3.5-flash-lite`) for literary story generation and **`gemini-nano-banana-2.1`** for face-personalized illustrations. Works immediately in free Template Preview mode before an API key is added.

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

