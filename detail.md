# Quentin Brivet Portfolio — Complete Details (`detail.md`)

Complete reference for the portfolio in `c:\Users\Deepan B\Desktop\portfolio`, documenting every page, section, piece of content, project fact, design token, interactive system, animation workflow, shortcut, storage key, and file.

---

## 1. Overview & Tech Stack

- **Subject**: **Quentin Brivet** — Product designer & design engineer based in Paris, France (`hello@quentinbrivet.fr`).
- **Source site**: `https://quentinbrivet.fr/` (1:1 multi-page Vite rebuild matching layout, copy, assets, CSS tokens, and interactive Figma-inspired workflows).
- **Theme default**: **Light mode** on first visit (persisted user toggle overrides via `localStorage['pf.theme.v1']`).

### Dependencies & Tooling ([package.json](file:///c:/Users/Deepan%20B/Desktop/portfolio/package.json))
| Category | Package / Tool | Version | Purpose |
| --- | --- | --- | --- |
| Build tool | `vite` | `^6.3.5` (built with `v6.4.6`) | Multi-page bundler (`es2022` target) |
| Language | `typescript` | `^5.8.0` | Strict type checking (`npm run typecheck`) |
| Animation | `gsap` | `3.15.0` | Timelines, `CustomEase`, `MotionPathPlugin`, `Flip`, `Draggable`, `InertiaPlugin`, `ScrollToPlugin`, `ScrollTrigger` |
| Smooth scroll | `lenis` | `1.3.27` | Smooth wheel scroll synced to `gsap.ticker` (`autoRaf: false`) |
| Routing | `@barba/core` | `^2.10.3` | Multi-page SPA transitions powering the Figma canvas transitions |
| Analytics | `@vercel/analytics` | `^1.5.0` | Production-only Web Analytics (disabled on localhost) |
| Fonts | Self-hosted `Geist Variable` | 100–900 wght | `/fonts/geist-latin-wght-normal.woff2` + `geist-latin-ext-wght-normal.woff2` |
| Hosting | Vercel ([vercel.json](file:///c:/Users/Deepan%20B/Desktop/portfolio/vercel.json)) | — | `outputDirectory: "dist"`, `trailingSlash: true`, long-lived immutable/SWR cache headers |

### Scripts
- `npm run dev` — Local Vite dev server
- `npm run typecheck` — `tsc --noEmit`
- `npm run build` — Production build to `dist/` (all 7 HTML routes)
- `npm run preview` — Serve `dist/` locally

---

## 2. Site Map & File Structure

### Published Routes ([vite.config.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/vite.config.ts))
| Route | File | Barba `namespace` | File Page Group (`fp`) | Canvas Grid (`col, row`) | Title |
| --- | --- | --- | --- | --- | --- |
| `/` | [index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/index.html) | `home` | `site` | `(0, 0)` | `Quentin Brivet — Product designer & design engineer, Paris` |
| `/work/` | [work/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/index.html) | `work` | `site` | `(1, 0)` | `Selected work — Quentin Brivet, product designer` |
| `/about/` | [about/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/about/index.html) | `about` | `site` | `(2, 0)` | `About Quentin Brivet — Product builder, design & code` |
| `/work/kura/` | [work/kura/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/kura/index.html) | `project` | `cases` | `(0, 0)` | `Kura, post-op pet follow-up on WhatsApp — Quentin Brivet` |
| `/work/withings/` | [work/withings/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/withings/index.html) | `project-withings` | `cases` | `(1, 0)` | `Withings Design System, AI-ready — Quentin Brivet` |
| `/work/cgl/` | [work/cgl/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/cgl/index.html) | `project-cgl` | `cases` | `(2, 0)` | `CGL 94 et 77, tenants’ association website — Quentin Brivet` |
| `/work/neomind/` | [work/neomind/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/neomind/index.html) | `project-neomind` | `cases` | `(3, 0)` | `Neomind Advisory, website & rebrand — Quentin Brivet` |
| *(unreleased)* | — | `project-neurora` | `cases` | `(4, 0)` | `Neurora` (Coming soon) |
| *(unreleased)* | — | `project-gentour` | `cases` | `(5, 0)` | `Gentour` (Coming soon) |

### Source Modules (`src/`)
| File | Responsibility |
| --- | --- |
| [main.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/main.ts) | Entry point: initializes Lenis, analytics, theme, dock, comments, boot loader, page mounts, and Barba.js canvas transitions |
| [vite-env.d.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/vite-env.d.ts) | Vite env and `@barba/core` type declarations |
| [motion.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/motion.ts) | GSAP plugin registration, custom eases, durations, `PAGES`/`FILE_PAGES`, `COMMENTS_CFG`, `PIN_COLORS`, DOM/storage/toast/focus helpers |
| [blob.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/blob.ts) | Deterministic 10-shape OKLCH blobatar SVG/data-URI engine, WCAG contrast clamping, 7-agent roster, and movement gaits |
| [gaze.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/gaze.ts) | Spherical eye-tracking controller updating `--mo-track-*` and `--mo-gz-*` CSS custom properties |
| [crew.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/crew.ts) | Multiplayer cursor factory (`createCursors`), global pointer tracker, and `createCrew` choreography helper |
| [theme.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/theme.ts) | Light/dark toggle with Figma **Variables Panel** (`.vp`), color transitions, and `Saruman` handoff hook |
| [dock.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/dock.ts) | Bottom floating dock: pill nav spring ink indicator, V/C tool buttons, comment count badge, and case-study switcher menu |
| [hero.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/hero.ts) | Hero entrance lift and floating objects (`Draggable`, `InertiaPlugin`, velocity edge-wrap throw, overlap bounce-back, circle collisions, `.float-frame`) |
| [home-deal.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/home-deal.ts) | Home `.is-hero` scroll lock, hero flick, fanned deck, Gandalf Auto Layout card deal, gap measurement badge, and return-to-hero push |
| [works.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/works.ts) | Works card scroll lift (`opacity: 1` at rest) and desktop hover video previews with `IntersectionObserver` preload |
| [footer.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/footer.ts) | Dynamic `--fit` wordmark sizing (`216px` at 1440 px / `52px` at 390 px), `chaos-peek` avatar trio with gaze, and chaos routing |
| [chaos.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/chaos.ts) | Full 16-second multiplayer **AgentChaos** takeover, autonomous editing loop, RGB/outline glitch burst, and clean revert |
| [about.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/about.ts) | OKLCH team faces + hover sparks, Paris clock & weather (`is_day`), folder toggle, `.ab-presence` stack + follow banner, roaming cursors + wave-hand hover, `Saruman` theme handoff |
| [comments.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/comments.ts) | Client-side comment tool: pins anchored via `data-comment-anchor`, anonymous animal identities, inline name/email expander, `@mention` menu, emoji picker (incl. custom SVGs), threaded replies, `BroadcastChannel` sync, and agent cursor reactions |
| [case-study.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/case-study.ts) | `data-blob` team avatars, film autoplay/pause toggles, `case-switch` crossfade, floating `.case-toc` rail, `BuildIt`, `NextCase` crew builder, and `Esc` home navigation |
| [build-it.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/build-it.ts) | Interactive Design → Code `[data-build]` crew animation (`Morgana`, `Saruman`, `Dumbledore`) |
| [canvas-transition.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/canvas-transition.ts) | Multi-frame Figma `CanvasStage`: boot loader, side-by-side miniature snapshots, `.cv-pages` cross-file sidebar, cursor mouse-avoidance |
| [analytics.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/analytics.ts) | Production-only `@vercel/analytics` `inject()` and `trackEvent()` wrapper |

### Configuration & Global Styles
- [public/styles.css](file:///c:/Users/Deepan%20B/Desktop/portfolio/public/styles.css) (`138,081` B) — single global stylesheet combining `main.css`, `avatar.css`, and `gaze.css` (`@property --mo-track-*`).
- [public/site.webmanifest](file:///c:/Users/Deepan%20B/Desktop/portfolio/public/site.webmanifest) — PWA manifest (`name: "Quentin Brivet"`, `short_name: "Quentin"`, `start_url: "/"`, white theme/background, SVG/180/512 icons).
- [vercel.json](file:///c:/Users/Deepan%20B/Desktop/portfolio/vercel.json) — `Cache-Control` headers: `/fonts/*` immutable 1 year; `/objects/*` and `/me/*` 7 days + 1 day SWR.

---

## 3. Global Persistent Shell (All 7 Pages)

Every HTML file shares the same `<body data-barba="wrapper">` shell:

1. **Pre-paint inline boot script**:
   - Reads `localStorage['pf.theme.v1']`; sets `data-theme="dark"` only if explicitly saved as `'dark'`, otherwise `'light'`, and updates `<meta name="theme-color">`.
   - Adds `is-pending` on `<html>`; adds `is-booting` on `/` if `sessionStorage['pf.loader.v1']` is unset and reduced motion is off.
   - CSS safety keyframes (`pf-boot`) force visibility after 4–5 s as a fallback.
2. **SEO, Open Graph, Twitter Card & Schema.org JSON-LD**:
   - Canonical URLs, `og:image` (`https://quentinbrivet.fr/og.png`, `1200×630`), `summary_large_image` Twitter tags, preloaded `Geist Variable` font, `.ico`/`.svg`/Apple touch icons, and `@graph` JSON-LD (`Person`, `WebSite`, plus `WebPage`, `CollectionPage`, `ProfilePage`, or `CreativeWork` + `BreadcrumbList` per route).
3. **Skip link**: `<a class="skip" href="#main" data-no-barba>Skip to content</a>`.
4. **Bottom floating dock** (`.dock.ui-panel`):
   - **Site navigation** (`.site-nav.pill-nav`): sliding white `.pill-nav__ink` clip-path highlight over `Home` (`/`), `Works` (`/work/`), `About` (`/about/`).
   - **Case-study switcher** (`.dock-case`, shown only on case pages where `.dock.is-case` hides `.site-nav`, `.dock__sep`, and `#toolbar`): grid icon linking to `/#works`, active project pill (`nav.webp` square icon + title + chevron), and expandable `#dock-cases` popover listing the 4 published case studies with card thumbnail, title, role, and year.
   - **Toolbar** (`#toolbar.cm-ui`): `Pointer (V)` and `Comment (C)` tool buttons with keycap hints, plus a dynamic `.tb-count` badge when comments exist on the current page.
5. **Top-right Theme button** (`.theme-btn`): half-moon icon + `Light` / `Dark` label, `D` hotkey, launches the Figma Variables Panel transition.
6. **Global overlays**:
   - `#comment-layer` — pinned comment markers rendered relative to `[data-comment-anchor]`.
   - `#canvas-transition` — fixed fullscreen Figma canvas for boot loader and route transitions.
   - `#live` — `.sr-only` `aria-live="polite"` announcer.
   - Dynamically appended: `.cm-overlay`, `.cm-panel` slide-out drawer, `.cm-toast` bottom prompt (`Press C to leave me a comment`), `.ab-presence` / `.ab-follow` on `/about/`, `.deal-layer` on `/`, `.theme-fx` Variables Panel, and `.chaos` overlay.

---

## 4. Design System & Tokens ([styles.css](file:///c:/Users/Deepan%20B/Desktop/portfolio/public/styles.css))

### Typography
- Primary stack: `"Geist Variable", "Geist Fallback", system-ui, -apple-system, sans-serif` (weights `100`–`900`).
- Fallback metrics (`Geist Fallback` → Arial/Helvetica): `size-adjust: 101.9%`, `ascent-override: 98.6%`, `descent-override: 28.9%`, `line-gap-override: 0%`.
- Fluid scales:
  - `--fs-12`: `0.75rem`, `--fs-14`: `0.875rem`, `--fs-16`: `1rem`, `--fs-22`: `1.375rem`
  - `--fs-h1`: `clamp(2rem, 4.6vw, 3.5rem)`
  - `--fs-case`: `clamp(2rem, 3.8vw, 3.25rem)`
- Weights & tracking: `--fw-regular: 400`, `--fw-medium: 500`, `--lh-none: 1`, `--lh-tight: 1.25`, `--lh-normal: 1.5`, `--ls-heading: -0.02em`, `--ls-display: -0.04em`.
- Case-study font override on `/work/kura/`: `DM Sans` (Google Fonts) + Adobe Typekit `hnc7mor.css` (Gelica fallback).

### Layout, Spacing, Radii & Z-Index
- **Spacing**: `--sp-4` (`4px`), `--sp-8`, `--sp-12`, `--sp-16`, `--sp-24`, `--sp-32`, `--sp-48`, `--sp-64`, `--sp-96`, `--sp-120`, `--sp-160`.
- **Containers**: `--container-grid: 1280px` (`1440px` at `>= 1920px`), `--container-wide: 1100px` (`1240px` at `>= 1920px`), `--container-text: 440px`, `--container-narrow: 400px`, `--gutter: 24px` (`16px` at `<= 760px`).
- **Radii**: `--r-4`, `--r-8`, `--r-12`, `--r-16`, `--r-24`, `--r-pill: 999px`, `--r-round: 50%`.
- **Breakpoints**: Phone `<= 600px`, Tablet `<= 760px`, Mobile card imagery `<= 1024px`, Wide desktop `>= 1920px`.
- **Z-index layers**: overlay `40`, comment layer `50`, nav `60`, panel `80`, toast `90`, canvas `200`, toolbar `210`, dialog `230`, deal-layer `210` (`calc(var(--z-canvas) + 10)`).

### Color Tokens (Light vs Dark)
| Token | Light (`:root`) | Dark (`html[data-theme="dark"]`) |
| --- | --- | --- |
| `--bg` | `#ffffff` | `#0e0e10` |
| `--surface` | `#ffffff` | `#1b1b1f` |
| `--fill` | `#f1f1f1` | `#1c1c20` |
| `--fill-asset` | `#fafafa` | `#131315` |
| `--line` | `#ececec` | `#232328` |
| `--text` | `#0d0d0d` | `#f2f2f3` |
| `--text-2` | `#6b6b6b` | `#9a9a9a` |
| `--text-3` | `#b5b5b5` | `#55555c` |
| `--accent` | `#3d8be8` | `#4c9bff` |
| `--owner` | `#0d0d0d` | `#5a5a63` |
| `--canvas-bg` | `#e5e5e5` | `#1e1e1e` |
| `--agent-purple` | `#9747ff` | `#b088ff` |
| `--agent-orange` | `#f24822` | `#ff7a5c` |
| `--agent-amber` | `#ffa629` | `#ffc266` |
| `--agent-green` | `#14ae5c` | `#3ad08a` |
| `--agent-cyan` | `#0fa9e8` | `#5ccaf5` |
| `--agent-pink` | `#ff24bd` | `#ff66d4` |
| `--agent-slate` | `#667799` | `#8fa0c4` |

### Project Theme Classes
| Class | `--c1` | `--c2` | `--asset-bg` |
| --- | --- | --- | --- |
| `.p-kura` | `#f2fde5` | `#ccff8d` (`--kura`) | `#f9f6ee` |
| `.p-withings` | `#eeedf1` | `#5e5a72` (`--withings`) | `#eeedf1` |
| `.p-cgl` | `#f6f3ec` | `#f72222` (`--cgl`) | `#f6f3ec` |
| `.p-neomind` | `#03081b` | `#0b1a4a` (`--neomind`) | `#03081b` |
| `.p-neurora` | `#7fa09d` (`--neurora`) | `#f2b98f` | `var(--neurora)` |
| `.p-gentour` | `#e8edfc` | `#2e62e6` (`--gentour`) | `#e8edfc` |

### Motion Tokens
- **Eases**: `ui.out` (`.22,1,.36,1`), `ui.in` (`.55,0,1,.45`), `ui.move` (`.65,0,.35,1`), `ui.spring` (`.34,1.56,.64,1`), `pop` (`back.out(2.2)`), `figmaZoomOut` (`M0,0 C0.55,0 0.18,1 1,1`), `figmaZoomIn` (`M0,0 C0.75,0 0.12,1 1,1`), `home.flick` (`.55,0,.85,.4`), `home.deal` (`.22,1,.36,1`), `home.push` (`.65,0,.35,1`), `gait.sneak` (`M0,0 C0.22,0 0.3,0.14 0.4,0.22 C0.48,0.28 0.54,0.29 0.6,0.3 C0.74,0.34 0.8,0.92 1,1`).
- **Durations**: `press: 0.12s`, `fast: 0.16s`, `base: 0.24s`, `slow: 0.4s`, `show: 0.6s`, `POP_SCALE: 0.8`.

---

## 5. Page-by-Page & Section-by-Section Breakdown

### A. Home — `/` ([index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/index.html))

#### Section 1: Hero (`.hero`, `data-comment-anchor="home-hero"`)
- **Floating 3D objects** (`.hero__objects`, draggable with inertia & physics):
  1. `keyboard.webp` (`--x: 10%`, `--y: 10%`, `--w: 150px`, `data-depth="0.6"`)
  2. `figma.webp` (`--x: 55%`, `--y: 5%`, `--w: 104px`, `data-depth="0.9"`)
  3. `strawberry.webp` (`--x: 77%`, `--y: 26%`, `--w: 130px`, `data-depth="0.5"`)
  4. `claude-code.webp` (`--x: 15%`, `--y: 64%`, `--w: 140px`, `data-depth="0.8"`)
  5. `bike.webp` (`--x: 71%`, `--y: 70%`, `--w: 190px`, `data-depth="0.7"`)
- **Centered content** (`.hero__inner`):
  - Circular avatar `/me/quentin.webp` (`72×72`, `fetchpriority="high"`).
  - Intro heading: `I’m` + Figma component-selected `<h1>` **`Quentin Brivet`** (purple bounding box + 4 corner handles `.sel__c`, `data-comment-anchor="home-name"`).
  - Company pill: `Currently at` → glossy link pill to `https://www.withings.com` with `/me/withings.webp` (`18×18`) + `Withings`.
  - Display tagline: `I design products and ship them with AI.`
  - Two lede paragraphs:
    - `Product designer and design engineer, based in Paris. Just graduated from HETIC.` (`HETIC` triggers a floating graduation cap `🎓` tooltip on hover/focus).
    - `I build products, design systems, AI workflows, websites and brands, end to end.`
  - Two glossy CTAs (`.hero__cta`):
    - Light pill: `Get in touch` (`mailto:hello@quentinbrivet.fr`, `data-no-barba`)
    - Blue pill: `Works` (`#works` — triggers Gandalf card deal)
  - Hint line: `Press [C]` (desktop) / `Tap [comment icon]` (touch) `to leave me a comment anywhere`.

#### Section 2: Selected Work (`.works#works`, `data-comment-anchor="home-works"`)
Hidden while `/` is locked in `.is-hero`, then dealt into a 2-column grid (1-column on mobile) with Gandalf's Auto Layout animation:

| # | Project | Class | Link | Year / Status | Role | Hover Film (`data-film`) | Card Images (Desk / Mobile) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **Kura** | `.p-kura` | `/work/kura/` | `2026` | `Product · Brand · Development` | `kura-folio-card.mp4` | `card.webp` / `card-mobile.webp` |
| 2 | **Withings Design System** | `.p-withings` | `/work/withings/` | `2026` | `Design Ops` | `withings-card.mp4` (`data-film-once`) | `card.webp` / `card-mobile.webp` |
| 3 | **CGL 94 et 77** | `.p-cgl` | `/work/cgl/` | `2026` | `Web · Brand` | `cgl-card.mp4` | `card.webp` / `card-mobile.webp` |
| 4 | **Neomind Advisory** | `.p-neomind` | `/work/neomind/` | `2025` | `Web · Brand` | `neomind-card.mp4` | `card.webp` / `card-mobile.webp` |
| 5 | **Neurora** | `.p-neurora` | `aria-disabled="true"` | `Coming soon` | `Web · Brand` | — | `card.webp` / `card-mobile.webp` |
| 6 | **Gentour** | `.p-gentour` | `aria-disabled="true"` | `Coming soon` | `Product · Brand` | — | `card.webp` / `card-mobile.webp` |

#### Section 3: Big Footer (`.big-footer`, `data-comment-anchor="footer"`) — reused on `/`, `/work/`, `/about/`
- **Component frame** (`.big-footer__frame`): diamond SVG icon + `Frame 12847` label above full-width fitted wordmark **`Quentin Brivet`** (`--fit` auto-computed: `216px` at 1440 px, `52px` at 390 px).
- **Social icon buttons** (`.socials`, `.glossy-icon`):
  - WhatsApp: `https://wa.me/33660053107`
  - Instagram: `https://www.instagram.com/madebyqwentin/`
  - LinkedIn: `https://www.linkedin.com/in/quentin-brivet-ab34581b8`
  - Dribbble: `https://dribbble.com/QuentinBrivet`
- **Legal & easter-egg button**: `© 2026` + `<button data-chaos>Let the agents work unsupervised</button>` (hover reveals 3 peeking OKLCH blobatars tracking pointer; click triggers full AgentChaos takeover on `/`, or jumps to `/` and runs it).

---

### B. Works Index — `/work/` ([work/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/index.html))
- **Intro header** (`.works__intro`, `data-comment-anchor="works-list"`): `<h1>Selected work</h1>` + lede `Work I designed, built and shipped. Different scales, different kinds of files.`
- **Grid** (`.works__grid`): identical 6 project cards as `/` (no `.is-hero` lock).
- **Big Footer** (`.big-footer`).

---

### C. About — `/about/` ([about/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/about/index.html))

Plus persistent top-right **`.ab-presence`** avatar stack (Quentin + 4 visible agents + `+3` dropdown to follow any roaming agent with `.ab-follow` banner).

1. **Intro** (`.about__intro`, `data-comment-anchor="about-intro"`):
   - Avatar `/me/quentin.webp` (`40×40`), chip `<h1>About</h1>`, claim `Product Builder — Design & Code.` (em dash has tooltip `"Human double dash"`).
   - 3 narrative paragraphs covering transition from designer to designer-engineer and AI-native workflows.
   - Glossy email CTA: `hello@quentinbrivet.fr`.
2. **Now** (`.now`, `data-comment-anchor="about-now"`):
   - Figma presence card (`.now__card.paris__card.is-away`): Quentin avatar with away dot, status **`Away`** / `Exploring Leonida` (GTA VI easter egg), live `Europe/Paris` clock (`[data-now-clock]`, 24-hour format).
   - Location: `Based in Paris, France` + live Open-Meteo weather (`[data-weather]`, `temperature_2m`, `weather_code`, `is_day` sun/moon icons).
   - Hover/tap pops 3 Paris objects out of the top-right corner: `paris-arc.webp`, `paris-eiffel.webp`, `paris-baguette.webp`.
3. **My toolkit** (`.about__toolkit`, `data-comment-anchor="about-toolkit"`):
   - Interactive folder (`Toolkit`, `7 items`) fanning out 7 3D objects on hover/focus/tap: `Figma`, `Claude Code`, `Notion`, `pen.dev`, `Supabase`, `Vercel`, `Mac` (carries `data-agent-swap="/objects/keyboard.webp"` metadata).
4. **Experience** (`.about__xp`, `data-comment-anchor="about-experience"`):
   | Company | Years | Role | Summary |
   | --- | --- | --- | --- |
   | **Withings** (`withings.webp`) | `2025–Now` | Product Designer | Designing new health features and looking after the design system, in Figma and Claude. |
   | **Kura** (`work/kura/nav.webp`) | `2025–Now` | Co-founder | VetTech SaaS that automates post-op follow-up over WhatsApp. Product, design and code. |
   | **Freelance (Quentin Brivet EI)** (`quentin-ei.webp`) | `2023–Now` | Product Builder — Design & Code | Identities, design systems, websites and apps. |
   | **Chiva-Som, Bangkok** (`chiva-som.webp`) | `2025` | Digital Marketing Intern | Digital strategy, CRM and editorial content for a luxury wellness resort in Thailand. |
   | **Synerg’hetic** (`synerghetic.webp`) | `2023–2025` | Project & Sales Lead | HETIC’s junior enterprise: sold and ran web projects, websites and SaaS products. |
5. **Education** (`.about__edu`, `data-comment-anchor="about-education"`):
   - **HETIC** (`hetic.webp`) — `2020–2026` — `Programme Grande École`
   - **Pratt** (`pratt.webp`) — `2023` — `Creative Career Program`
6. **Off the clock** (`.offc`, `data-comment-anchor="about-off"`):
   - Sentence with 3 hover/focus pop-up dotted words: `ride` (`bike.webp`), `run` (`running.webp`), `cook` (`strawberry.webp`), ending `"for friends — slightly Bear-coded."`
7. **Team** (`.about__team`, `data-comment-anchor="about-team"`):
   | Name | Spec | Role | Color Token | Blobatar (`hue` / `shape`) | Gait | Description |
   | --- | --- | --- | --- | --- | --- | --- |
   | **Quentin** | Direction | Product Builder & Design Engineer | `--accent` | Photo (`/me/quentin.webp`) | — | Writes briefs, sets direction, approves every pixel. |
   | **Merlin** | Copy | Content & microcopy | `--agent-cyan` | `235` / `0.82` | `curve: 1.8`, `power1.inOut`, overshoot `0.1`, distracted | Case study structure, UI labels, alt text, errors. |
   | **Morgana** | Front-end | Components & interactions | `--agent-pink` | `345` / `0.93` | `curve: 0.8`, `power3.out`, adjust | Cards, dock, comment composer, case study blocks. |
   | **Gandalf** | Motion | Animation & transitions | `--agent-purple` | `298` / `0.965` | `curve: 0.8`, `sine.inOut`, pace `0.75` | GSAP timelines, canvas transitions, home deal, tour. |
   | **Jafar** | Data | Backend & comments | `--agent-orange` | `34` / `0.99` | `curve: 1.6`, `gait.sneak`, swerve `0.25`, flinch | Comment pinning, email delivery & replies. |
   | **Saruman** | Design system | Tokens & theming | `--agent-slate` | `264` / `0.54` | `straight`, `expo.out`, snap `8` | CSS tokens synced with Figma variables, light/dark modes. |
   | **Dumbledore** | Quality | Accessibility & review | `--agent-amber` | `69` / `0.1` | `curve: 1.3`, `sine.inOut`, pace `0.8`, approach | Contrast ratios, keyboard paths, reduced motion, PR review. |
   | **Panoramix** | Assets | Images & performance | `--agent-green` | `152` / `0.89` | `straight`, `back.out(1.7)`, pace `1.7` | Asset sizing, compression, lazy loading. |
8. **Big Footer** (`.big-footer`).

---

### D. Case Study — Kura (`/work/kura/`) ([work/kura/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/kura/index.html))
- **Close button**: top-left `×` button (`Escape` returns home).
- **Hero** (`case-hero`): Kura tag pill (`icon.svg`), H1 `"From a school project to a product used in vet clinics"`, lede, facts ledger:
  - Role: `Product, design, build` | Team: Me + 2 blobatars (Business co-founder, Designer) | Year: `2025–26 · HETIC` | Outcome: `5 clinics · 19 pets followed`.
- **Cover Film** (`.case-cover--film`): `kura-folio.mp4` (desktop) / `kura-folio-mobile.mp4` (`<= 760px`), posters `kura-folio-poster.webp` / `kura-folio-mobile-poster.webp`, autoplays in viewport with pause/play button.
- **Chapters** (auto-indexed by floating `.case-toc` rail):
  1. **Context**: Oct 2025 start → 10 July 2026 production launch, team of 3.
  2. **Problem**: Owner interviews (8 + survey) → clinic pivot; pull quote from vet nurse (`vet-nurse.webp`, Dec 2025): *"I spend more than 15 hours a week on the phone, reassuring people about benign questions."*
  3. **Approach**: Shifted to B2B vet clinics; rapid n8n + Lovable prototype to validate & sell.
  4. **Solution**: WhatsApp-first checkups, no app install; wide desktop/phone product swap (`a-product*.webp`), split timeline/WhatsApp (`a-timeline.webp`, `a-whatsapp.webp`), triage principle ("An answer, not a score"), interactive **`case-switch`** toggle comparing quiet checkup (`a-inbox-day1*.webp`) vs emergency (`a-inbox-day5*.webp`).
  5. **Build**: Back-end first, ~20 PRDs in repo, Meta API verification, test harness / verification loop; tools strip (`Figma`, `pen.dev`, `Notion`, `Claude Code`, `Supabase`, `Vercel`); narrow JSON protocol visual (`a-protocol.webp`); "Zero silent send" bug lesson; login visual (`a-login*.webp`).
  6. **Impact**: Key figures ledger — **`2`** clinics in production since July 2026, **`1h15`** won per follow-up, **`1–3 min`** owner reply time.
- **Next case study**: **Withings Design System** (`/work/withings/`).

---

### E. Case Study — Withings Design System (`/work/withings/`) ([work/withings/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/withings/index.html))
- **Hero**: Withings pill (`me/withings.webp`), H1 `"Turning a static Figma library into an AI-ready design system"`, facts:
  - Role: `Product Designer & Design Engineer` | Team: Me + 2 Product Designers + Product Managers (`data-blob`) | Year: `2026 · Apprenticeship` | Outcome: `6 features prototyped with it`.
- **Cover**: `cover.webp` / `cover-mobile.webp` (`Remedy_IA Design System`).
- **Chapters**:
  1. **Context**: Three designers bottlenecked by hardware pre-specs & onboarding copy tweaks; raw `.fig` import broke anatomy & icons.
  2. **Build**: Individually rebuilt **62 JSX files** matching production; split previews (`a-charts.webp`, `a-biomarker.webp`).
  3. **Workflow**: Core system separated from **7 starting templates** (3 custom screen templates + 4 linear flows); AI flows treated as interactive pre-specs with mandatory designer review checkpoint; base library previews (`a-base.webp`, `a-cell.webp`).
  4. **Tooling & Impact**: Built **Claude2Figma** plugin — drag-and-drop HTML export → clean Auto-Layout frames, color variables, and Aeonik text styles restored in Figma.
- **Next case study**: **CGL 94 et 77** (`/work/cgl/`).

---

### F. Case Study — CGL 94 et 77 (`/work/cgl/`) ([work/cgl/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/cgl/index.html))
- **Hero**: CGL pill (`work/cgl/icon.svg`), H1 `"From 100 pages sorted by status to a site that leads every visitor to a volunteer"`, facts:
  - Role: `Design, content, CMS, build` | Team: Me + board (`data-blob`) | Year: `Oct 2026 · Freelance` | Outcome: `×2.7 requests a month · 26 guides`.
- **Cover**: `cover.webp` / `cover-mobile.webp`.
- **Chapters**:
  1. **Before**: Old WordPress last updated Aug 2021; `before.webp` comparison.
  2. **After**: Three-step path from home to volunteer (`after.webp`); eviction page vs rewritten guide (`fiche-before-after.webp`).
  3. **Bridge**: 4 decisions — (1) Problems not statuses (green tenant door / blue amicale door: `door-locataire.webp`, `door-amicale.webp`, `door-amicale-desk.webp`), (2) One main action leading to adaptive 7-subject contact form (`end-of-page*.webp`), (3) Typo/synonym-forgiving search put back (`search.webp`), (4) Old site scraped into 20 rewritten + 6 new guides keeping exact legal claims (`network.webp`).
  4. **The other user**: Plain-French **Prismic CMS** with 25 visual variation previews, settings cut from 10 tabs to 6, 17 of 22 anchor fields removed (`build-cms.webp`).
  5. **Build**: 5-step sequence (structure/wireframes → Figma design system + Pencil handoff → content model → scripted Prismic setup → block-by-block build checked at 4 widths); tools strip (`Figma`, `Pencil`, `Claude Code`, `Vercel`, `Prismic`); responsive strip (`widths.webp` at `375`, `768`, `1024`, `1440`).
- **Next case study**: **Neomind Advisory** (`/work/neomind/`).

---

### G. Case Study — Neomind Advisory (`/work/neomind/`) ([work/neomind/index.html](file:///c:/Users/Deepan%20B/Desktop/portfolio/work/neomind/index.html))
- **Hero**: Neomind pill (`work/neomind/nav.webp`), H1 `"A first website and a rebrand for a finance consultancy"`, facts:
  - Role: `Brand, design, build` | Team: Me (solo) | Year: `2025` | Outcome: `Logo · Website`.
- **Cover**: `cover.webp` / `cover-mobile.webp`.
- **Chapters**:
  1. **Context**: French EPM & CCH Tagetik consultancy (Wolters Kluwer partner) with no website.
  2. **Approach**: 2–3 hour FigJam UX workshop → site map + home layout → 3 weeks design / 6 weeks dev (`a-workshop.webp`).
  3. **Solution**: Redrawn mark + Webflow build; tools strip (`Figma`, `Webflow`); brand showcase (`a-brand.webp`, theme-aware `a-brand-grid.webp` / `a-brand-grid-dark.webp`, `a-brand-icon.webp`), mobile sections (`a-main.webp`), desktop expertise tabs (`a-tabs.webp`), article & client case templates (`a-content.webp`).
- **Next case study**: **Kura** (`/work/kura/`).

---

## 6. Interactive Systems, Physics & Animations

1. **First-visit Boot Canvas** (`runBootCanvas` in [canvas-transition.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/canvas-transition.ts)):
   - Fires once per session on `/` (`sessionStorage['pf.loader.v1']`).
   - Renders the live `Home` miniature frame inside the `#e5e5e5` / `#1e1e1e` Figma dot canvas (`z: 0.5 → 0.58`, `0.6 → 0.66` mobile), `.cv-avatars` top-right presence bar, 4 collaborative agent cursors sweeping in with pointer avoidance, selection handles + `W × H` pill, then zooms in (`figmaZoomIn`, `0.65s`). Safety timeout: `2600ms`.
2. **Home Scroll Lock & Gandalf Auto Layout Card Deal** ([home-deal.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/home-deal.ts)):
   - `/` starts locked in `.is-hero` / `html.home-locked`.
   - Wheel down, swipe up, `ArrowDown`/`PageDown`/`Space`/`End`, or **Works** CTA flicks `.hero` up (`home.flick`, `0.4s`), deals all 6 cards into a fanned stacked deck (`scale: 0.35`, staggered `0.16s`), flies **Gandalf** to pick each card (`.deal-pick`), pops `⇧ A` keycap, morphs `.deal-sel` into blue `Auto layout`, deals cards into `.works__grid`, and displays the pink `.deal-gap` badge (`24` px at 1440 px; `−24` + bouncing card during chaos mode).
   - Wheel/swipe up at `scrollY <= 1` or `ArrowUp`/`PageUp` pushes `.hero` back down (`home.push`, `0.55s`).
3. **Multi-Frame Figma `CanvasStage` Barba Transitions** ([canvas-transition.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/canvas-transition.ts)):
   - Same-file transitions (`Home ↔ Work ↔ About`, or between case studies): zooms out (`figmaZoomOut`), shows real prefetched neighboring page frames side-by-side (top 4 images loaded eagerly), pans with mid-pan zoom dip (`zr`), runs `FakeCursors` actions (`selector`, `mover`, `resizer`, `stroller`) with live pointer avoidance (`AVOID_RADIUS = 120`, `AVOID_PUSH = 44`), flips dock mid-transition, and zooms in (`figmaZoomIn`).
   - Cross-file transitions (`site ↔ cases`, e.g., `Work → Kura`): slides in the dark `.cv-pages` sidebar (`Folio26_27 ▾`, `Perso`, `Pages`, `Layers`) and animates a cursor clicking the target file page tab before panning and zooming in.
4. **Hero Floating Object Physics** ([hero.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/hero.ts)):
   - Idle sine float + `.float-wrap` mouse parallax (`gsap.quickTo`).
   - `Draggable` + `InertiaPlugin` bounds & edge resistance (`0.7`), live `.float-frame` Figma selection box with live `W × H` readout, velocity edge-wrap throw (`|vx| > 2500`), bounce-back when `> 30%` overlaps `.hero__inner`, and ticker-driven circle collision physics.
5. **Theme Variables Panel** ([theme.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/theme.ts)):
   - Reads light/dark CSS tokens directly from `document.styleSheets`, registers `<color>` `@property` transitions (`0.28s`), pops `.vp` (`Variables / Collections / Theme · 2 modes`), flies `Saruman` cursor in (accepting handoff from `/about/`), slides `.vp-active`, flips variable rows every `50ms` with blue tint flash, closes panel, and saves `pf.theme.v1`.
6. **AgentChaos Takeover** ([chaos.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/chaos.ts), [footer.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/footer.ts)):
   - Hovering `[data-chaos]` pops 3 random animated OKLCH blobatars with `attachGaze`.
   - Clicking launches a 16 s multiplayer takeover (`Saruman`, `Dumbledore`, `Merlin`, `Jafar`, `Gandalf`): raw draw boxes, character-by-character retyping, avatar swap to `/me/quentin-chaos.webp`, CTA auto-layout + `⌘D` clones (`Book a call`, `Start free trial`), hue-rotated floating object clones, outline/RGB glitch sequence, cursor orbit, autonomous editing loop, work renaming on scroll, and `The agents are cooking…` → `Your agents are off-script` dialog with `Revert to last version` (`⌘Z` / `Esc`) and full DOM restoration.
7. **About Multiplayer Presence & Team** ([about.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/about.ts)):
   - Exact OKLCH animated blobatars (`.mo-root`) with spherical pointer gaze and hover star-sparks (`.team__sparks`).
   - Top-right `.ab-presence` avatar stack (`+3` menu) lets visitors follow any roaming agent with `.ab-follow` banner (wheel/touch/Esc stops following).
   - Roaming cursors move with personality gaits (`applyGait`), swap their arrow for a waving hand SVG on hover with agent-specific greetings, and hand `Saruman` over to the theme Variables Panel.
8. **OKLCH Blobatar & Spherical Gaze Engine** ([blob.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/blob.ts), [gaze.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/gaze.ts)):
   - Deterministic NFC-normalized hash seeding 10 body shapes (`round`, `organic`, `boxy`, `capsule`, `nub`, `cloud`, `droplet`, `hexagon`, `sun`, `triangle`), OKLCH gamut clamping, WCAG contrast checks (`1.25` head/bg, `4.5` eye/head), blink/saccade CSS timings, and spherical eye projection (`hover: hover` & `pointer: fine`, reduced-motion aware).
9. **Comments System** ([comments.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/comments.ts)):
   - `C` toggles comment mode, click pins to nearest `[data-comment-anchor]` (or % x / px y).
   - Persistent anonymous animal identity (`Anonymous Otter/Fox/...`), optional `Add your name` + email validation, `@mention` autocomplete (Quentin + 7 agents), emoji picker with custom SVGs (`/emoji/custom/manifest.json`), threaded replies, cross-tab `BroadcastChannel('pf-comments')` + `storage` sync, and summoning the mentioned agent's cursor to reply inline.
10. **Works Hover Videos & Case-Study Extras** ([works.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/works.ts), [case-study.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/case-study.ts), [build-it.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/build-it.ts)):
    - Desktop fine pointers (`>= 1025px`, non-`saveData`) preload hover MP4s `200px` before entering the viewport (`withings-card.mp4` plays once).
    - Case studies add floating `.case-toc` chapter rail, viewport-synced film play/pause, GSAP `case-switch` crossfade, `[data-build]` Design→Code crew builder, and `.case-next[aria-disabled]` crew construction loop.

---

## 7. Keyboard Shortcuts, Storage Keys & Analytics

### Shortcuts
| Key | Action |
| --- | --- |
| `V` | Switch toolbar to Pointer mode |
| `C` | Toggle Comment mode |
| `D` | Toggle Light / Dark theme (Variables Panel) |
| `Esc` | Close composer → exit comment mode → close comments panel → close dock case menu → stop following → revert AgentChaos → return Home from case study |
| `⌘Z` / `Ctrl+Z` | Revert AgentChaos takeover |
| `ArrowDown` / `PageDown` / `Space` / `End` | Deal works grid from `/` hero state |
| `ArrowUp` / `PageUp` | Return to hero from top of `/` works state |

### Browser Storage Keys
| Store | Key | Value |
| --- | --- | --- |
| `localStorage` | `pf.theme.v1` | `'light'` or `'dark'` |
| `localStorage` | `pf.comments.v1` | JSON array of pinned comments & threaded replies |
| `localStorage` | `pf.identity.v2` | JSON `{ name, email, color }` for commenter identity |
| `sessionStorage` | `pf.loader.v1` | `'1'` once the first-visit boot canvas has played |
| `BroadcastChannel` | `pf-comments` | Cross-tab sync trigger for comments |

### Analytics Events ([analytics.ts](file:///c:/Users/Deepan%20B/Desktop/portfolio/src/modules/analytics.ts))
Active only when `import.meta.env.PROD` and hostname is not `localhost` / `127.0.0.1` / `[::1]` (URL hash stripped before sending):
- `theme_toggle` (`{ theme }`)
- `comment_posted` (`{ page, anchor }`)
- `chaos_triggered`
- `page_transition` (`{ to }`)

---

## 8. Asset Inventory (`public/`)

| Directory | Contents |
| --- | --- |
| `/fonts/` | `geist-latin-wght-normal.woff2`, `geist-latin-ext-wght-normal.woff2` |
| `/objects/` | `bike.webp`, `claude-code.webp`, `crystal.svg`, `figma.webp`, `keyboard.webp`, `mac.webp`, `notion.webp`, `pen-dev.webp`, `prismic.webp`, `running.webp`, `strawberry.webp`, `supabase.webp`, `vercel.webp`, `webflow.webp` |
| `/me/` | `quentin.webp`, `quentin-chaos.webp`, `quentin-ei.webp`, `withings.webp`, `hetic.webp`, `pratt.webp`, `chiva-som.webp`, `synerghetic.webp`, `paris-arc.webp`, `paris-eiffel.webp`, `paris-baguette.webp` |
| `/emoji/custom/` | `manifest.json`, `figma.svg`, `pixel-perfect.svg`, `ship-it.svg` |
| `/work/kura/` | `nav.webp`, `icon.svg`, `card*.webp`, `kura-folio*.mp4`, `kura-folio*-poster.webp`, `vet-nurse.webp`, `a-product*.webp`, `a-timeline.webp`, `a-whatsapp.webp`, `a-inbox-day1*.webp`, `a-inbox-day5*.webp`, `a-protocol.webp`, `a-login*.webp` |
| `/work/withings/` | `nav.webp`, `card*.webp`, `withings-card.mp4`, `cover*.webp`, `a-charts.webp`, `a-biomarker.webp`, `a-base.webp`, `a-cell.webp` |
| `/work/cgl/` | `nav.webp`, `icon.svg`, `card*.webp`, `cgl-card.mp4`, `cover*.webp`, `before.webp`, `after.webp`, `fiche-before-after.webp`, `door-locataire.webp`, `door-amicale*.webp`, `end-of-page*.webp`, `search.webp`, `network.webp`, `build-cms.webp`, `widths.webp` |
| `/work/neomind/` | `nav.webp`, `card*.webp`, `neomind-card.mp4`, `cover*.webp`, `a-workshop.webp`, `a-brand*.webp`, `a-main.webp`, `a-tabs.webp`, `a-content.webp` |
| `/work/neurora/` | `card.webp`, `card-mobile.webp` |
| `/work/gentour/` | `nav.webp`, `card.webp`, `card-mobile.webp` |
| Root | `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-512.png`, `og.png`, `site.webmanifest`, `styles.css` |

---

## 9. Key Differences & Implementation Notes

- **Light mode default**: Unlike the live site's OS-color-scheme fallback, all 7 HTML files default to `light` unless the user explicitly toggles dark mode (`pf.theme.v1`).
- **Client-side comments**: No backend `/api/comment` server is connected; comments persist locally in `localStorage` and sync across tabs via `BroadcastChannel`.
- **About autonomous layout edits**: Roaming cursors, personality gaits, hover wave-hand greetings, `.ab-presence` follow stack, toolkit folder, and `Saruman` theme handoff are implemented; the About-page autonomous layout-rewriting jobs (`team-order`, `team-grid`, `upload` Mac↔Keyboard swap, `easing` panel) are intentionally omitted.
- **External dependencies in Kura**: `/work/kura/` references Google Fonts (`DM Sans`) and Adobe Typekit (`hnc7mor.css`), which fall back cleanly to `Geist Variable` offline or on unlisted domains.
- **Reduced motion**: Every motion module checks `prefers-reduced-motion: reduce` and disables zoom transitions, card deals, parallax, gaze tracking, film autoplay, and AgentChaos while preserving readable content and navigation.
