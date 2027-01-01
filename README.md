# STYLE — Personal Menswear Wardrobe PWA

A production-ready Next.js (App Router) + TypeScript Progressive Web App for managing a personal menswear wardrobe, backed by **Supabase**, **Gemini API**, and **Open-Meteo** weather.

## Stack

- **Framework:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Framer Motion
- **Database & Storage:** Supabase (`wardrobe_items`, `outfits`, `wear_logs`, and `wardrobe` storage bucket)
- **AI:** `@google/genai` (`gemini-2.5-flash`) for garment photo auto-tagging and 3-outfit styling
- **Weather:** Open-Meteo (no API key required)

## Setup

1. Copy `.env.example` to `.env.local` and fill in your credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   GEMINI_API_KEY=
   ```
2. Run `supabase/schema.sql` in your Supabase SQL Editor to create the tables, indexes, and `wardrobe` storage bucket.
3. Install dependencies and run locally:
   ```bash
   npm install
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```
