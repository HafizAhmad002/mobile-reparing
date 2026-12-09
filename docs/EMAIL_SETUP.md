# Email setup (FixZeno)

The server sends email through any normal mail account (SMTP). Nothing is sent until you fill in
the settings below, and a mail problem never stops a booking: the order is saved first, the email
is sent after.

## What gets emailed

| When | Who gets it |
| --- | --- |
| Customer books a repair / orders | Customer (confirmation) and you (the admin) |
| You confirm the visit | Customer |
| You complete the repair | Customer: thank-you, price, discount, receipt, warranty, review link |
| Customer presses "Problem again? Claim warranty" | You: a new warranty order, with what the customer wrote |
| Customer sends a message about an order | You: the message and a link to open the order |

The same events also show in the admin panel (bell icon). You can switch the emails to yourself off in
**Admin → Settings → Notifications → "Email me for new orders and messages"**. Emails to customers
are not affected by that switch.

## Quick start with Gmail (good for testing)

1. In your Google Account turn on **2-Step Verification**.
2. Go to **Google Account → Security → App passwords**, create one called "FixZeno" and copy the
   16 letters. This is **not** your normal Gmail password.
3. Open `backend/.env` and set:

   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_USER=youraddress@gmail.com
   SMTP_PASSWORD=the16letterapppassword
   MAIL_FROM=youraddress@gmail.com
   ```
4. Restart the backend.
5. Open **Admin → Settings → Notifications** and press **Send me a test email**. It goes to your admin
   login email. It will tell you if it worked, or if the user name / password was refused.

Keep `backend/.env` private. Never paste the password into a chat or commit it to git.

## When the domain goes live

Gmail limits how many emails you can send and customers see your Gmail address. For the real site use
an address on your own domain, such as `hello@fixzeno.co.uk`:

- **Google Workspace**, **Zoho Mail** or **Microsoft 365**: same steps as above, with their SMTP host.
- Or a sending service such as **Brevo**, **Resend** or **Mailgun**: they give you an SMTP host, user
  and password.

At your domain provider add the **SPF** and **DKIM** records your mail provider shows you (and
optionally DMARC). Without them, emails often land in spam. Then set `MAIL_FROM` to the address on your
domain.

## If the test email fails

- "refused the user name or password": check `SMTP_USER` / `SMTP_PASSWORD`. For Gmail it must be an App password.
- "could not be sent": check `SMTP_HOST` and `SMTP_PORT` (587 for most providers) and that the server can reach the internet.
- "not set up": `SMTP_HOST` is empty, or you did not restart the backend after editing `.env`.
- Sent but not received: look in the spam folder.

## WhatsApp

The "WhatsApp" buttons open WhatsApp with the message ready and you press Send. Sending by itself,
with no window opening, needs the **WhatsApp Business Platform (Cloud API)** or a service such as
Twilio, a business number connected to it, and message templates approved by WhatsApp. When you have a
WhatsApp business number, the completion message can be sent from the server in the same way as the
email. Until then the button stays.
