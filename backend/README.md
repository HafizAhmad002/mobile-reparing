# FixZeno API

FastAPI + MongoDB Atlas backend for the FixZeno phone repair website.

## 1. Set up MongoDB Atlas (once)

1. Create a free cluster at https://www.mongodb.com/atlas.
2. **Database Access:** add a database user with a strong password.
3. **Network Access:** add your computer's IP address ("Add Current IP Address").
4. **Connect → Drivers:** copy the connection address.

## 2. Settings

Open `.env` (if it is missing, copy `.env.example` to `.env`) and set `MONGODB_URL` to your
address, with the real password in it. `SECRET_KEY` must be filled in too.

If the password has characters such as `@ : / ? #`, they must be URL-encoded (`@` becomes
`%40`). A password made of only letters and numbers avoids this.

## 3. Run the backend

Easiest: double-click `start-backend.bat` in the project folder and keep its window open.

If the database can't be reached, the server still starts: the website says the database is not
connected, http://localhost:8000/health says why, and the server connects by itself (it tries
every 10 seconds) once the problem is fixed. The usual reason is that your IP address is not in
Atlas → Network Access.

Or by hand (Windows PowerShell, inside `backend`):

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**Admin login:** set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`; the admin is created when the
backend starts. Or create one by hand: `python create_admin.py you@example.com "Your Name"`.
Admins can only be made this way (in code).

- Try every endpoint: http://localhost:8000/docs
- Check it is working: http://localhost:8000/health

The database collections are created automatically. To reset a password, run `create_admin.py`
with the same email (changing `.env` does not change an existing admin).

## 4. Run the website (a second PowerShell window, inside `frontend`)

```powershell
npm install
npm run dev
```

Open http://localhost:5173. **The website needs the backend to be running.**

The admin logs in at http://localhost:5173/admin. The website has no link to it, and no log in or
sign up for customers. On the live site the admin panel has its own address (see "The admin's own
address" below).

With `ADMIN_AUTO_LOGIN=true` in `.env`, the admin panel opens without a password, but only in a
browser on the same computer as the server. Keep it `false` on a live server.

Use `localhost:5173` exactly. For any other address, add it to `CORS_ORIGINS` in `backend/.env`.

## Who uses what

- **Customers have no accounts on the website.** They get a booking reference, and on the Track
  page they enter just that reference. (The API still has `/auth/signup` and
  `/auth/my-orders`, but no page uses them.)
- **Automatic emails to customers** (these need the SMTP settings below): a thank-you with the
  tracking number when they order, a confirmation when you confirm the visit, and a thank-you with
  the price, payment, warranty and review link when you complete the job. WhatsApp is not
  automatic: completing a job opens WhatsApp with the message written, and you press Send.
- **Reviews:** a customer can leave one review from their completed order (`/track/<ref>`). It shows
  on the home page with their first name only (`GET /api/reviews`). You can hide one from the order
  page; use that for abuse or spam, not to hide honest bad reviews.
- **Admins** log in at `/admin`. Their account has the role `admin`, which can only be given
  by `.env` or `create_admin.py`. A customer's login is always refused by every `/api/admin` address.

## Prices

Prices start from the client's spreadsheets (`app/price_list.json`, made by
`tools/import_prices.py`). In **Admin → Settings → Prices** the owner can change them:

- **By phone or tablet model:** the price of one repair on one model (saved as `modelPrices`,
  e.g. `"phone|apple|iphone 13|screen": {"fixed": 49.5}`). It beats the price list. An empty price
  means "we quote it".
- **My services:** services the owner makes up (`services`): a name, a price, a discount (percent or
  pounds, with an offer name and an optional last day), an extra charge, and models. Models can
  have their own fee, and "only these models" limits who is offered the service. Customers can pick
  a service when they book, and it shows on the Prices and Services pages.
- **Whole groups (bulk):** change a price for a group of models at once.

The server works out every estimate (`rules.estimate`), so these prices are used for bookings too.
A deleted service's name is kept in `serviceNames`, so old orders and reports still show it.

## Business details and email

- **Admin → Settings** holds your phone, WhatsApp, email, opening hours, technician name and
  accessory prices. Until you fill them in, the website shows `[placeholders]`.
- **Admin → Settings → Accessories**: change the price, stock, name, type, description and picture of
  every item, and add your own items. Built-in items can't be deleted (set their stock to 0 to hide
  them); items you added can be deleted.
- **Instagram / Facebook links** (Settings → Business): the icons at the bottom of the website only
  show once you add a link. The **Privacy Policy** and **Terms** pages (`/privacy`, `/terms`) are
  plain starting texts: have them checked before you go live.
- **Email** (confirmations and receipts to customers; new orders, warranty claims and customer
  messages to you): put `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD` in `.env` and restart, then press
  **Send me a test email** in Admin → Settings. Step by step: [`docs/EMAIL_SETUP.md`](../docs/EMAIL_SETUP.md).
- **Change the admin password** in Admin → Settings.

## Photos and videos

All files are saved on **this server's disk**, in `UPLOAD_DIR` (default: `backend/uploads`).
MongoDB stores only a short link such as `/files/3f9c….jpg`. The API puts `BACKEND_URL` in
front, so the website can use the link directly in `<img>` and `<video>`. When your server
address changes, change `BACKEND_URL`; the saved links keep working.

- Booking uploads: `POST /api/orders/{ref}/attachments`. Photos up to 5 MB, videos up to 50 MB,
  5 files per order.
- Chat and technician pictures: send `"data:image/jpeg;base64,…"` (JPEG, PNG or WebP);
  the API saves it as a file and returns the link.
- Deleting an order or a customer's data also deletes the files.
- **Privacy:** the file names are long and random, so they can't be guessed, but anyone who is
  given a link can open it without logging in.
- The files exist only on the computer that received them. If two computers use the same Atlas
  database, links to the other computer's files won't open.

## Code

```
app/
  main.py        starts the app
  config.py      settings from .env
  database.py    MongoDB connection
  security.py    admin login and limits on repeated tries
  admins.py      creates admin accounts
  mail.py        optional email about new orders
  schemas.py     checks everything the website sends
  rules.py       free times, prices, postcodes, order steps (no database)
  data.py        starting prices, areas, accessories, message templates
  bookings.py    new orders and the calendar
  workflow.py    status, quotes, warranty, chat, live location
  customers.py   admin customer list and data deletion
  files.py       saves photos and videos on this server
  shared.py      business settings, notifications, CSV
  routes/        the API addresses: public, auth, orders, admin
tests/
```

## API (all under `/api`)

| Who | Endpoints |
| --- | --- |
| Anyone | `GET /settings`, `/accessories`, `/availability`, `/availability/earliest`; `POST /estimate`, `/area-check`, `/contact` |
| Ordering | `POST /orders/repairs`, `/orders/accessories`, `/orders/lookup` |
| One order | `GET /orders/{ref}`, `/orders/{ref}/availability`, `/orders/{ref}/calendar.ics`; `POST` `reschedule`, `cancel`, `quote-answer`, `warranty-claim`, `messages`, `attachments` |
| Sign up / log in | `POST /auth/signup` (customers only), `/auth/login` (admin or customer) |
| Logged in | `GET /auth/me`, `/auth/my-orders`; `POST /auth/logout-all`, `/auth/change-password` |
| Admin | `/admin/orders`, `/admin/schedule`, `/admin/reports/…`, `/admin/customers/…`, `/admin/notifications`, `/admin/settings`, `/admin/accessories`, `/admin/templates`, `/admin/messages`, `/admin/preferences` |

**Who is asking**

- A customer, for one order: the booking reference in the address (`/orders/FP-AB12CD`). It is
  random (about a billion possibilities) and wrong tries are limited per visitor. Treat it like a
  password: anyone who has it can see and change that order (message, cancel, reschedule).
- Photos straight after booking: header `X-Upload-Token: <uploadToken>` (1 hour).
- A logged-in person: header `Authorization: Bearer <token>`. An admin's login lasts 12 hours, a
  customer's 30 days. Booking accepts the header but doesn't need it.

Errors look like `{ "detail": "message" }`.

The server decides prices, estimates, travel time and order status. It never trusts the browser
for these, and it never lets two visits take the same time.

## Tests

```powershell
pip install -r requirements-dev.txt
pytest
```

Without a test database only the rule tests run. To run all of them against Atlas:

```powershell
$env:TEST_MONGODB_URL = "your Atlas address"
pytest
```

They use, and **delete**, only a database called `fixpoint_test`. They are slower over the
internet.

## The admin's own address

One website build serves both addresses. Point `admin.your-domain.co.uk` (a subdomain) at the same
website, then set:

| File | Setting |
|---|---|
| `frontend/.env`, before `npm run build` | `VITE_ADMIN_HOST=admin.your-domain.co.uk` and `VITE_SITE_URL=https://www.your-domain.co.uk` |
| `backend/.env` | `CORS_ORIGINS=https://www.your-domain.co.uk,https://admin.your-domain.co.uk` and `ADMIN_URL=https://admin.your-domain.co.uk` |

At the admin address the header shows an "Admin panel" button. At the normal address there is no
button, and `/admin` shows "page not found". This only hides the panel: the password is what
protects it.

## Going live on a VPS

- Set `CORS_ORIGINS` and `FRONTEND_URL` to your website address, and `SHOW_DOCS=false`.
- Keep `ADMIN_AUTO_LOGIN=false`.
- Build the website with `VITE_API_URL` set to the API's address (see `frontend/.env.example`).
- Use HTTPS for both the website and the API.
- Set `BACKEND_URL` to the API's public address, e.g. `https://api.yourdomain.com`.
- Set `UPLOAD_DIR` to a folder **outside the code**, e.g. `/var/lib/fixzeno/uploads`, so
  updating the code can't remove files. The app's user must be able to write to it.
- **Back up that folder.** Atlas backups contain only the links, not the files.
- Watch the free disk space.
- If you use nginx, add `client_max_body_size 51m;`. Its default of 1 MB would block uploads.
- If you are moving from your computer, copy your `uploads` folder to the new `UPLOAD_DIR`.
- Use a new `SECRET_KEY`, and add the server's IP address in Atlas → Network Access.
- Start with: `uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers`
- Use HTTPS. Run **one** server process (the limits on repeated tries are kept in memory).
- Behind a proxy, set `FORWARDED_ALLOW_IPS` to its address so each visitor is limited
  separately.

## Not included

Automatic SMS or WhatsApp messages to customers, and online payments. If you forget the admin
password, run `create_admin.py` again.
