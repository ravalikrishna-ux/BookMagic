# BookMagic — Personalized AI Storybooks & Family Keepsakes

BookMagic brings together personalized children's adventure books, family origin stories (*The Story of Us*), and magical newborn/child portraits (*Little Dreamers Studio*) into one cohesive heirloom publishing web app powered by **Next.js** and **Google Gemini AI**.

## Features

- **Adventure Storybook Studio**: Enter a child's name and age (1–8), upload an optional photo to turn into illustrated character art, choose from 6 adventure themes (`Travel`, `Cooking`, `Bedtime`, `Social Skills`, `Space Explorer`, `Enchanted Forest`), learning goals (`Skill`, `Knowledge`, `Fun`), occasions, illustration styles, page count (4/6/8), and a personal handwritten dedication.
- **The Story of Us (Family Origin Book)**: Guided 4-step family memory builder capturing parents, children, pets, how you met, shared hobbies, milestones, family values, and tone (`Sentimental`, `Funny`, `Adventurous`, `Poetic`).
- **Little Dreamers Portrait Studio**: Upload a baby or child photo and transform it into 6 studio portrait themes (`Whimsical Fairy`, `Moonbeam Voyager`, `Woodland Nest`, `Tiny Cape Hero`, `Storybook Crown`, `Heirloom Classic`) with side-by-side comparison, PNG download, and one-click transfer into a new storybook.
- **Interactive Spread Reader**: Two-page heirloom book reader with live page/dedication text editing, per-page illustration redraw, Web Speech read-aloud narration, keyboard navigation, IndexedDB local bookshelf storage, and a dedicated print/PDF booklet stylesheet.
- **Instant Magic Preview Mode**: Works immediately even before an API key is configured, and upgrades automatically to live `gemini-3.5-flash-lite` + `gemini-nano-banana-2.1` (with automatic Gemini 3.1 Flash Image fallback) once `GEMINI_API_KEY` is added.

## Getting Started Locally

```bash
npm install
cp .env.example .env.local
# Add your GEMINI_API_KEY to .env.local (optional — Preview Mode works without it)
npm run dev
```

Open `http://localhost:3000`.

## Deploying to Vercel

1. Import `ravalikrishna-ux/BookMagic` at [vercel.com/new](https://vercel.com/new).
2. Add the environment variable `GEMINI_API_KEY` (from [Google AI Studio](https://aistudio.google.com/apikey)) in **Project Settings → Environment Variables**.
3. Deploy — Next.js App Router API routes (`/api/health`, `/api/generate-story`, `/api/generate-image`) run securely as Vercel Serverless Functions so your API key is never exposed to the browser.
