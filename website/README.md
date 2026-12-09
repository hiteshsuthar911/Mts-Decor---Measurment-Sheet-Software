# MTS Decor — Public Branding Site (Astro)

Static Astro website served at `/branding` (`https://mtsdecor.software/branding`).

## Structure
- `astro.config.mjs` — Configured with `base: '/branding'` and `output: 'static'`
- `src/layouts/Layout.astro` — Base HTML shell, typography, and metadata
- `src/components/` — Modular Astro sections (`Navbar`, `Hero`, `Features`, `BentoShowcase`, `CalculatorDemo`, `DesktopSection`, `Footer`)
- `src/styles/branding.css` — Obsidian & gold theme styles
- `public/assets/logo.png` — Brand logo

## Commands
- `npm run dev` — Run Astro dev server locally (`http://localhost:4321/branding`)
- `npm run build` — Build static output to `website/dist/`
