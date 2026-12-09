# FixZeno: redesign and audit report

9 December 2026. The state before this work is saved in the git branch
`backup/before-redesign-2026-12-08` (not pushed).

Related files: [picture inventory](IMAGES.md), [files changed](FILES_CHANGED.txt),
screenshots in [audit/screens](audit/screens/) (`before` and `after`, each with desktop, tablet and
mobile).

## 1. Before you go live

| | What | Why |
|---|---|---|
| 1 | Enter phone, WhatsApp, email and hours in Admin → Settings | They are hidden on the website until you do |
| 2 | Put `SMTP_USER` and `SMTP_PASSWORD` (a Gmail app password) in `backend/.env` | No email is sent without them |
| 3 | Replace or confirm the pictures marked in [IMAGES.md](IMAGES.md) | Rights are not recorded for most of them |
| 4 | If any copy of the project containing `backend/.env` was shared, change the Atlas password and `SECRET_KEY` | Those values must be treated as seen |
| 5 | Check that claims on the site are true: the 3-month warranty, the About page text, "often in one visit" | They are shown to customers as promises |
| 6 | Follow section 7 | |

## 2. Issues found and fixed

| Severity | Problem | Where | Fix | Checked by |
|---|---|---|---|---|
| High | A built site without `VITE_API_URL` sent visitors' browsers to `localhost` | `lib/api.js` | No `localhost` fallback in a built site; the build warns | Build |
| High | Placeholder contact details were shown to visitors | `data/site.js` and pages using it | Hidden until entered in Settings | Screenshots |
| Medium | Someone could type a web link as their name and have it delivered in a FixZeno email | `backend/app/mail.py` | Links are never repeated in emails | Backend test |
| Medium | Password-free admin relied on too few checks if left on by mistake on a server | `routes/auth.py` | Also needs both site addresses to be `localhost` and no proxy header | Backend test |
| Medium | Choosing an earliest free time, then pressing Review quickly, said "Choose an arrival time" | `pages/Booking.jsx` | The button waits for the times to load | Booking test |
| Medium | Keyboard users could tab out of the menu, cart and pop-ups | `hooks/useDialog.js` | Focus stays inside, Escape closes, focus returns | Keyboard test |
| Medium | The whole site was one 687 kB script and fonts came from Google | `App.jsx`, `index.css` | Pages load when opened; fonts are served by the site | Build, Lighthouse |
| Medium | Generic look: gradients, pills, decorative underlines, very large headings, repeated buttons | Whole site | One colour and type system, shared buttons and fields | Screenshots |
| Low | The footer jumped while a page loaded | `components/Layout.jsx` | The footer waits for the page | Lighthouse: CLS 0 |
| Low | The map was downloaded before anyone scrolled to it | `components/MapCard.jsx` | Loads when about to be seen | Lighthouse |
| Low | The price list was sent uncompressed (38 kB) | `backend/app/main.py` | Compressed to 5 kB | Backend and browser tests |
| Low | Database errors were logged in full and could include personal details | `backend/app/main.py` | Only the error type and code are logged | Code review only |
| Low | Admin schedule was wider than a 320 px phone | `admin/Schedule.jsx` | Columns can shrink | Width test |
| Low | Screen-reader problems: a link name that did not match its text, calendar dates, activity log | Services page and admin | Fixed | Automatic accessibility checks |
| Low | Reviews that failed to load looked like "no reviews" | `home/Reviews.jsx` | Separate error with "Try again" | Browser test |
| Low | No way to skip the menu with a keyboard | `Header.jsx` | "Skip to content" link | Keyboard test |

## 3. Test results

All tests used a throw-away database on this computer. The live Atlas database was not touched and
no real email was sent.

| Test | Result |
|---|---|
| Backend tests (API and business rules, including the UK clock changes) | 70 passed |
| Backend lint (ruff) | Passed |
| Website build | Passed |
| Website lint (oxlint) | 0 errors, 67 warnings (React advice, not failures) |
| Browser tests: public pages, customer journeys, admin, security (123, after the cookie and admin-address changes) | 123 passed (22 journeys, then the other 101) |
| Public and admin address on a production build with `VITE_ADMIN_HOST` set | As expected: no button and "page not found" at the public name; button and password form at the admin name |

**Not executed**

- Sending a real email (no SMTP settings) and sending a WhatsApp message (the admin button opens
  WhatsApp with the text ready; a person presses Send).
- The real map, address and postcode services: tests use stand-ins.
- Safari, Firefox and physical phones: only Chrome, at phone, tablet and computer sizes.
- A manual run with a screen reader.
- The live server: nothing was deployed.
- Load testing.

## 4. Screen sizes

| Pages | Widths checked for sideways scrolling | Result |
|---|---|---|
| 15 public pages | 320, 360, 375, 390, 414, 430, 768, 820, 1024, 1280, 1440, 1536, 1920, and 844×390 (phone sideways) | No sideways scrolling |
| 9 admin screens | 320, 390, 768, 1024, 1280, 1920 | No sideways scrolling |

The receipt and an opened order are covered by screenshots and journey tests, not by the width loop.
The `before` screenshots of the receipt and a completed order exist for computer size only.

## 5. Security

| Area | State |
|---|---|
| Admin addresses | Refuse visitors, made-up tokens and customer tokens (tested) |
| Another customer's order | Needs the random booking reference (no phone digits); wrong guesses are limited (tested) |
| Database injection, typed markup | Refused, and shown as plain text (tested for the cases in `e2e/security.spec.js`) |
| Uploads | Size limit, and the file's real content is checked (tested) |
| Uploaded photos and videos | No login needed: anyone holding the exact link can open it. Names are long and random |
| Browser access from other sites (CORS) | Only the configured website address (tested) |
| Sessions | Admin: 12 hours, ends with the tab. Customer accounts: 30 days. Changing the password logs out other devices |
| Kept in the browser | Cart and favourites (cookies, about six months); booking reference and 4 digits; an unfinished booking until it is sent or the tab is closed |
| Admin panel address | With `VITE_ADMIN_HOST` set, `/admin` and the admin button exist only at that address and on your own computer. The password is still what protects it |
| Secrets | `.env` files are ignored by git and none is in the git history |
| Headers | Set by the API; for the website in `public/_headers` (Netlify, Cloudflare) and `vercel.json` |
| Service worker | Stores the app's own files only, never data |

Remaining risks: the limits on repeated tries are kept in memory, so run one server process; the
content security policy does not restrict scripts; no outside penetration test was done.

## 6. Speed and accessibility (Lighthouse, production build on this computer)

Accessibility, best practices and SEO scored **100** on all seven pages measured, on phone and
computer settings. The automatic checks cannot prove full WCAG 2.2 AA conformance.

| Page | Computer: speed / LCP | Phone: speed / LCP |
|---|---|---|
| Home | 99 / 0.8 s | 77 / 3.9 s |
| Services | 99 / 0.8 s | 80 / 4.3 s |
| Prices | 99 / 0.9 s | 91 / 2.8 s |
| Shop | 99 / 0.9 s | 84 / 4.0 s |
| Book | 99 / 0.8 s | 89 / 3.2 s |
| Track | 99 / 0.8 s | 89 / 3.1 s |
| Contact | 100 / 0.6 s | 83 / 3.1 s |

CLS (layout movement) was 0 on every page. **The phone targets (speed 90, LCP 2.5 s) are not met**
on most pages. The main reason is that each page is built inside the visitor's browser; building the
public pages in advance (prerendering) is the next step. INP cannot be measured in a lab; check it
with real visitors after launch. Scores vary by a few points between runs, and a live server will
give different numbers.

## 7. Putting it online

**Website** (in `frontend`): create `.env` with

```
VITE_API_URL=https://api.your-domain.co.uk
VITE_SITE_URL=https://www.your-domain.co.uk
VITE_ADMIN_HOST=admin.your-domain.co.uk
```

then `npm ci` and `npm run build`, and publish the `dist` folder. `VITE_SITE_URL` creates the
sitemap, `robots.txt` entry and link previews.

**Admin address**: also set `CORS_ORIGINS` (both addresses) and `ADMIN_URL` on the backend; see
"The admin's own address" in [backend/README.md](../backend/README.md).

**Backend**: follow "Going live on a VPS" in [backend/README.md](../backend/README.md). In short:
`ADMIN_AUTO_LOGIN=false`, `SHOW_DOCS=false`, a new `SECRET_KEY`, real `FRONTEND_URL`,
`BACKEND_URL` and `CORS_ORIGINS`, HTTPS, one server process, and back up the uploads folder.

**Run the tests again**: `npm run test:e2e` in `frontend`, `pytest` in `backend`.

## 8. Other limitations

- The privacy policy and terms have not been checked by a lawyer.
- `frontend/public/folder mein _redirects` is a stray file that gets published. It was left in place.
- `images/login.jpg` and `images/hero/iphone.png` are not used and can be deleted.
- No online payment, and no automatic SMS or WhatsApp.
- On the screenshots, names, orders and reviews are test data.
