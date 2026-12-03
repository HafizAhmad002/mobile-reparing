# FixPoint API

FastAPI + MongoDB Atlas backend for the FixPoint phone repair website.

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

## 3. Run the backend (Windows PowerShell, inside `backend`)

```powershell
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

**Admin login:** set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`; the admin is created when the
backend starts. Or create one by hand: `python create_admin.py you@example.com "Your Name"`.

- Try every endpoint: http://localhost:8000/docs
- Check it is working: http://localhost:8000/health

The database collections are created automatically. To reset a password, run `create_admin.py`
with the same email (changing `.env` does not change an existing admin).

## 4. Run the website (a second PowerShell window, inside `frontend`)

```powershell
npm install
npm run dev
```

Open http://localhost:5173. The admin panel is at http://localhost:5173/admin; log in with your
admin email and password. **The website needs the backend to be running.**

Use `localhost:5173` exactly. For any other address, add it to `CORS_ORIGINS` in `backend/.env`.

## Who uses what

- **Customers have no accounts.** They book, then follow the order on the Track page. The browser
  remembers their bookings; on another device they enter the booking reference and the last 4
  digits of their phone number.
- **Customers get no automatic messages.** They see updates on the Track page. To tell them
  something, use the WhatsApp buttons in the admin panel.
- **Only the admin logs in.**

## Business details and email

- **Admin → Settings** holds your phone, WhatsApp, email, opening hours, technician name and
  accessory prices. Until you fill them in, the website shows `[placeholders]`.
- **Email for new orders** (optional): put `SMTP_HOST`, `SMTP_USER` and `SMTP_PASSWORD` in
  `.env`, restart, and switch on "Email me for new orders". For Gmail use
  `smtp.gmail.com` and an *App password* (Google Account → Security), not your normal password.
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
| Admin login | `POST /auth/login`, `/auth/logout-all`, `/auth/change-password`; `GET /auth/me` |
| Admin | `/admin/orders`, `/admin/schedule`, `/admin/reports/…`, `/admin/customers/…`, `/admin/notifications`, `/admin/settings`, `/admin/accessories`, `/admin/templates`, `/admin/messages`, `/admin/preferences` |

**Who is asking**

- A customer, for one order: header `X-Order-Phone: <phone number or last 4 digits>`. Wrong tries
  are limited.
- Photos straight after booking: header `X-Upload-Token: <uploadToken>` (1 hour).
- The admin: header `Authorization: Bearer <token>`. The login lasts 12 hours.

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

## Going live on a VPS

- Set `CORS_ORIGINS` and `FRONTEND_URL` to your website address, and `SHOW_DOCS=false`.
- Build the website with `VITE_API_URL` set to the API's address (see `frontend/.env.example`).
- Use HTTPS for both the website and the API.
- Set `BACKEND_URL` to the API's public address, e.g. `https://api.yourdomain.com`.
- Set `UPLOAD_DIR` to a folder **outside the code**, e.g. `/var/lib/fixpoint/uploads`, so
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

Messages to customers by email, SMS or WhatsApp, and online payments. If you forget the admin
password, run `create_admin.py` again.
