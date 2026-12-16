# MAARIF MUN — 2nd Edition website

A scroll-driven cinematic introduction (the Earth, already on screen at load → spin and dive to Pakistan → the gavel → the community of nations → the book) that becomes a full editorial conference website with delegate registration.

**Stack:** Next.js 16 (App Router, static export) · React 19 · TypeScript · Three.js r187 · GSAP 3 + ScrollTrigger · Tailwind CSS 4.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # static site in ./out — upload anywhere
```

## The Secretariat dashboard — `/admin`

Everything is managed from **yoursite.com/admin**. No code editing is needed.

| Page | What it does |
|---|---|
| **Overview** | Registrations, confirmed delegates, verified revenue, seats filled, a 30-day chart, committee occupancy, latest registrations. Updates live. |
| **Delegates** | Search, filter, sort and export to CSV. Open a delegate to see the receipt, **verify** or **reject** the payment, reopen, resend an email, keep private notes, and see every email sent. |
| **Seats** | The live country matrix for each committee. Click a seat to see who holds it, or to hold / mark taken / release it manually. |
| **Messages** | Contact-form messages (mark read, reply, archive). |
| **Website content** | The CMS: every heading, paragraph, committee, seat, portfolio, schedule item, FAQ, Secretariat contact, 3D-intro caption, brand colour and section switch. Changes are live the moment you press **Save**. "Restore original" brings any section back to the launch content. |
| **Payments** | Open/close registration, seat-hold time, fees per category, currency, the payment **QR code**, bank / JazzCash / Easypaisa accounts and the instructions delegates see. |
| **Email & API** | The **Resend API key**, the **sender** address, the **recipient** inboxes, reply-to, notification switches, the three delegate email templates, and a test-email button. |
| **Team** | (Owner) add Secretariat members as *Admin* or *Owner*, change roles, remove access. |
| **Activity log** | Who changed what and when — payments, content, settings, seats, keys. |

**Security.** Sign-in needs a password **and** a 6-digit code from an authenticator app (two-step verification is compulsory). The database itself refuses every request that isn't from a Secretariat member with two-step verification — this is enforced on the server, not just in the page. API keys are stored in a locked table that only the server functions can read; the dashboard can replace them but never show them. Registration and contact forms are rate-limited per device, have a bot trap, and can use Cloudflare Turnstile. Idle dashboards sign out after an hour.

### The delegate journey

1. The delegate registers on the site. The seat is **held** (amber in the matrix) for the hold time set under Payments; nobody else can take it.
2. They land on the **payment page** (`/pay`) with the amount, reference ID, your QR code and accounts. They also get a *Registration received* email with a private link back to that page.
3. They pay and upload a screenshot of the receipt. You get an email; the delegate shows as **To verify**.
4. You check the receipt and press **Verify payment**. The seat turns **taken** and the delegate gets the *Seat confirmed* email. (Or **Reject** with a reason — the seat is released and they're told why.)
5. Unpaid holds expire automatically and the seat reopens.

## First-time setup (about 10 minutes)

1. **Provision the owner privately.** Use the Supabase dashboard to create a verified Auth user and add that user ID and email to the admins table with the owner role. The public setup route is disabled. Each admin or owner signs in at /admin and verifies an authenticator code. Only owners manage email settings, credentials and membership.
2. **Email (Resend).** At [resend.com](https://resend.com): add and verify your domain (it gives you DNS records to add), then create an API key with *Sending access*. In the dashboard → **Email & API**: paste the key, set the sender email (on that domain, e.g. `registrations@yourdomain.com`), add the Secretariat inbox(es) that should receive registrations, and press **Send test**.
   - Emails to the Secretariat have the delegate as reply-to, so pressing *Reply* answers the delegate directly.
3. **Payments.** Upload the QR code, fill in the account details and fees.
4. **Supabase sign-in links.** In the Supabase dashboard → *Authentication → URL Configuration*, set **Site URL** to your live address and add `https://yourdomain.com/admin/` to **Redirect URLs** (needed for "Forgot password" emails).
5. Add your team under **Team**.

## Deploying (on any Vercel account)

1. Push this folder to a GitHub repository (without `node_modules`, `.next` and `out`).
2. In the Vercel account you want to use: **Add New → Project →** import the repository. Vercel detects Next.js; keep the defaults.
3. Optional environment variables (the defaults already point at the live Supabase project):

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (default: `https://yxrlnxbnhhznkrzdghue.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (safe to expose) |
| `NEXT_PUBLIC_BASE_PATH` | only if the site is served from a sub-folder, e.g. `/mun` |

4. Deploy, add your domain, then do step 4 of *First-time setup* with the final address.

`npm run build` makes a fully static site in `out/`, so Netlify, Cloudflare Pages or cPanel hosting also work.

## Observers

Choose Observer at registration and select Maarif or non-Maarif affiliation. The configured observer rate and early-bird rules apply. The registration reference identifies the pass without reserving a committee seat. Review school affiliation when verifying payment. The Registrations dashboard includes an Observers filter.

## Backend (Supabase project in the Pak Turk Maarif account)

- Database, storage, sign-in and the server functions run on Supabase. Nothing extra to host.
- `supabase/functions/` — source of the server functions: `register`, `payment`, `contact`, `admin` (verify/reject/resend/team), `setup-owner`. They are already deployed. To redeploy after changes: `supabase functions deploy <name> --project-ref yxrlnxbnhhznkrzdghue` (register, payment and contact use `--no-verify-jwt`).
- For existing installations, run `supabase/migrations/20261214000000_registration_age.sql` before releasing the new site and redeploying `register`. The frontend also sends a temporary age prefix in the experience field for compatibility with the previous function. Run the migration again after deploying the function to backfill transitional registrations. Older registrations keep a blank age. Delegations use the first Secretariat WhatsApp contact.
- **Email verification and family registration** — run `supabase/migrations/20261216120000_one_registration_per_email.sql` followed by `supabase/migrations/20261216130000_shared_family_email.sql`, then deploy `register` and `contact` (both with `--no-verify-jwt`) and `admin`. Each child can use the same parent email. Each registration emails a fresh 6-digit code and saves nothing until it is entered, so sending must work: press **Send test** in the dashboard first. Field rules live in `supabase/functions/_shared/validate.ts` and are shared by the site and the functions.
- `supabase/schema.sql` — the full database schema, policies and storage rules, and `supabase/seed-content.json` the launch content, for rebuilding on a new project.
- Free Supabase projects pause after a week with no traffic; upgrade to Pro before registration opens, or visit the site/dashboard regularly.

## How the experience is built

```
components/intro/
  CinematicIntro.tsx     sticky full-screen stage, captions, loader, sound/skip controls, title-page hand-off
  engine/Engine.ts       renderer, post-processing, camera spline, lights, the GSAP ScrollTrigger timeline
  engine/earth.ts        Earth surface shader, cloud layer, ray-marched atmospheric scattering, Pakistan reticle
  engine/space.ts        NASA deep star map + point-star field
  engine/gavel.ts        lathe-turned gavel and sound block, impact light, shockwave
  engine/flagRing.ts     obsidian plinth, gun-metal ring, brass finials, 18 cloth-simulated flags
  engine/book.ts         articulated leather book: hinged cover, spine with raised bands, page block, bending flyleaves
  engine/audio.ts        synthesised hardwood impact (Web Audio), starts only after a user gesture
  engine/quality.ts      device tiers (texture size, samples, bloom, pixel ratio)
components/site/          Header, overview + countdown, about, committees (seat matrix), schedule, advisers,
                          registration (live delegate pass), contact (WhatsApp + email), FAQ, footer
components/admin/         the Secretariat dashboard (sign-in, two-step verification, all pages)
components/pay/           the delegate payment page
lib/content.ts            launch content (the CMS edits a copy of it in the database)
lib/site.tsx              loads live content, settings and seat status for the public site
lib/supabase.ts           Supabase client and server-function calls
lib/titleLayout.ts        shared layout of the book's title page and its HTML twin
```

- **One timeline.** Every scene is a set of tweens on one state object, scrubbed by a single ScrollTrigger (`Engine.bindScroll`); positions are shared with the HTML captions through `components/intro/engine/timeline.ts`. A critically damped follow on top of the scrub keeps every motion at continuous velocity, so wheel steps never jerk the camera, gavel or pages. Scrolling backwards replays everything in reverse. The gavel strike is triggered by the scroll but played in real time (an accelerating swing), so the head always lands flat on the block and, so the sound, camera shake, light pulse, shockwave and the gavel's time-based rebound all land together.
- **The venue.** The globe is rotated with a quaternion that puts Hayatabad, Peshawar (34.0151° N, 71.5249° E) at the centre with north up. The camera then follows a Catmull-Rom spline from deep space down to the venue. The surface there uses real Sentinel-2 imagery and real elevation data.
- **Hand-off.** The camera pushes into the book's title page. An HTML replica of that page fades in, and it is the first page of the website.
- **Loading.** The Earth and sky load first, behind a progress indicator. Wood, leather, fabric, flags and the HDR environment load in the background once the Earth is on screen. Rendering pauses whenever the intro is off screen. All GPU resources are disposed on unmount.
- **Accessibility and fallbacks.** With `prefers-reduced-motion`, the intro is a single still frame with an "Enter" button. Without WebGL, a pre-rendered poster is shown. Phones and low-memory devices get 2k textures, fewer atmosphere samples, no bloom and a capped pixel ratio. All content remains available as real HTML.

## Regenerating assets

Source assets and licences are listed in **ASSETS.md**. The scripts in `scripts/` rebuild every texture from the original downloads.
