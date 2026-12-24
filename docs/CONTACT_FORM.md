# Connecting the Contact & Newsletter Forms

Both forms work out of the box as **validated, accessible, honest forms** — but until you connect an endpoint they will tell visitors that submissions aren't connected yet. Nothing is faked and nothing is sent anywhere.

There are two independent endpoints in `js/config.js`:

```js
contact: {
  endpoint: "",      // ← paste your contact form endpoint here
  method: "POST",
  timeoutMs: 15000,
  extraFields: {},
  // ...
},
newsletter: {
  endpoint: "",      // ← paste your newsletter endpoint here
  method: "POST",
  timeoutMs: 15000,
  extraFields: {},
  // ...
}
```

You can use the same provider for both (usually two separate forms/IDs) or different providers.

---

## 1. How the forms behave

### Contact form ("Start a conversation")

Fields: Name (`#contact-name`), Email (`#contact-email`), Interest (`#contact-interest`, optional free text with suggestions from `services.items[].title`), Message (`#contact-message`).

| State | What the visitor sees |
| --- | --- |
| Invalid input | Inline messages under each field (`role="alert"`), nothing is sent. Name required; email required and must look valid; message required with at least 10 characters. |
| No endpoint configured | An error-style status: `contact.notConfiguredMessage` ("This form isn't connected yet…"). **Input is kept**, nothing is sent, no success is shown. |
| Sending | Submit button is disabled, shows `contact.sendingLabel`, the form gets `aria-busy="true"`. |
| Success | Green status (`role="status"`) with `contact.successMessage`, fields are cleared, errors cleared, button restored. |
| Failure | Error status (`role="alert"`) with the server's message when available, otherwise `contact.errorMessage` or the timeout message. **Input is kept** so the visitor can retry or copy it. |
| Editing after a result | Any edit to a field clears the previous status message. |

### Newsletter form

Field: Email (`#newsletter-email`). Validation: required, must look valid. Loading state shows "Subscribing…" and disables the button. Success shows `newsletter.successMessage` in a `role="status"` element and clears the email field; failure keeps the email and shows the error in a `role="alert"` element.

---

## 2. Request format

The forms send a `fetch` request to your endpoint with:

| Header | Value |
| --- | --- |
| `Accept` | `application/json` |
| `Content-Type` | `application/json` (only for non-GET/HEAD methods) |

Because the request uses `application/json` and is cross-origin, browsers send a **CORS preflight `OPTIONS` request first**. Your endpoint must allow it (all mainstream form services do).

### Contact payload

```json
{
  "form": "contact",
  "name": "Ada Lovelace",
  "email": "ada@example.com",
  "interest": "Mountain Adventures",
  "message": "We are planning ten days in the Alps next spring…",
  "page": "https://yourdomain.com/",
  "submittedAt": "2026-06-15T09:30:00.000Z",
  "team": "private-travel"
}
```

- `page` is the URL of the page that submitted the form; `submittedAt` is an ISO-8601 timestamp generated in the browser.
- `extraFields` from `contact.extraFields` are merged in (the example shows `team`). Use this for hidden provider fields such as `_subject`, `access_key` or `_gotcha`.
- `interest` may be an empty string when the visitor leaves it blank.

### Newsletter payload

```json
{
  "form": "newsletter",
  "email": "reader@example.com",
  "page": "https://yourdomain.com/",
  "list": "journal",
  "source": "site"
}
```

`list` and `source` come from `newsletter.extraFields`.

### Response contract

The form treats a submission as **successful only when both** are true:

1. The HTTP status is 2xx (`response.ok`), **and**
2. The JSON body (if any) does not explicitly say `"success": false` or `"ok": false`.

That means all of these are understood correctly:

| Endpoint response | Treated as | Message shown |
| --- | --- | --- |
| `200` with `{"ok": true}` or `{}` or empty body | Success | Your configured `successMessage` |
| `200` with `{"success": false, "message": "Please confirm your email."}` | Failure | "Please confirm your email." |
| `422` / `400` with `{"error": "Invalid email"}` | Failure | "Invalid email" |
| `400` with `{"message": "…"}` | Failure | The `message` text |
| `400` with `{"errors": ["Email is required"]}` or `{"errors": {"email": ["Email is required"]}}` | Failure | First error message |
| `500` / `503` with an empty or non-JSON body | Failure | Your configured `errorMessage` |
| Network error / blocked by CORS / offline | Failure | Your configured `errorMessage` |
| No response within `timeoutMs` | Failure | "The request timed out. Please try again." |

When looking for a server-provided error message the code checks `error`, then `message`, then the first entry of `errors` (array or object). Non-JSON responses are tolerated.

`method: "GET"` is supported if an endpoint expects query parameters instead of a JSON body, but almost all form services expect `POST`.

---

## 3. Connect a hosted form service (recommended, no code)

These services give you a public form endpoint URL that accepts JSON POSTs from browsers. **No secret API key is needed in your config** — the endpoint ID is designed to be public. They also provide spam filtering and email notifications.

### Formspree

1. Create an account at [formspree.io](https://formspree.io) and a new form.
2. Copy the endpoint shown on the form's *Integration* tab: `https://formspree.io/f/<form-id>`.
3. Paste it into `contact.endpoint` (and create a second form for `newsletter.endpoint`).

```js
contact: {
  endpoint: "https://formspree.io/f/yourContactFormId",
  extraFields: { _subject: "New trip enquiry from the website" },
  // ...
},
newsletter: {
  endpoint: "https://formspree.io/f/yourNewsletterFormId",
  // ...
}
```

Formspree's dashboard lets you add a reCAPTCHA or honeypot; if you use a honeypot field, put it in `extraFields` (the template has no hidden fields of its own).

### Getform

1. Create a form at [getform.io](https://getform.io) and copy its endpoint: `https://getform.io/f/<form-id>`.
2. Paste it into `endpoint` (use a separate form for newsletter if you want separate inboxes).

### Basin

1. Create a form at [usebasin.com](https://usebasin.com) and copy its endpoint: `https://usebasin.com/f/<form-id>`.
2. Paste it into `endpoint`. Optional Basin settings such as subject or honeypot can be added through `extraFields` if your Basin form uses named fields.

### Web3Forms

1. Get a free **access key** for your domain at [web3forms.com](https://web3forms.com). This key is a public, form-scoped key meant to be used in client-side code — it is not a secret, but you can restrict it to your domain in their dashboard.
2. Set the endpoint to `https://api.web3forms.com/submit` and pass the key through `extraFields`:

```js
contact: {
  endpoint: "https://api.web3forms.com/submit",
  extraFields: {
    access_key: "your-web3forms-access-key",
    subject: "New enquiry from yourwebsite.com",
    from_name: "Website contact form"
  },
  // ...
}
```

Web3Forms returns `{"success": true, …}` on success and `{"success": false, "message": "…"}` on failure, which matches the response contract above.

### Newsletter services

Most email marketing platforms (Mailchimp, ConvertKit, Beehiiv, MailerLite…) do not accept cross-origin JSON posts from a static page. Two simple options:

- Use a form relay such as Formspree / Basin / Getform with a newsletter form, and subscribe the collected address manually or via their integration.
- Or point `newsletter.endpoint` at your own small serverless function (see below) that calls the newsletter platform's API with a secret stored on the server.

> **Tip:** the contact payload includes `"form": "contact"` and the newsletter includes `"form": "newsletter"`, so a single custom endpoint can route both by inspecting that field.

---

## 4. Custom endpoint / serverless function (keeps secrets on the server)

Never place a provider's secret API key (for example a Resend, SendGrid, Mailgun or Mailchimp API key) in `js/config.js` — everything in `js/config.js` is visible to every visitor. Instead, deploy a tiny endpoint on your own host (Vercel, Netlify, Cloudflare Workers, etc.), store the secret as a server-side environment variable, and set `endpoint` to that function's URL.

Example — a Netlify/Vercel-style function that emails you through [Resend](https://resend.com):

```js
// api/contact.js  (server-side — never shipped to the browser)
import { Resend } from "resend";

const ALLOWED_ORIGIN = "https://yourdomain.com"; // use "*" only for quick testing

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

  const { form, name, email, message, submittedAt, page } = req.body || {};
  if (typeof email !== "string" || !email.includes("@") || (form === "contact" && (!name || !message))) {
    return res.status(400).json({ error: "Please complete the required fields." });
  }

  const resend = new Resend(process.env.RESEND_API_KEY); // secret stays on the server
  const subject = form === "newsletter" ? "New newsletter subscriber" : `New enquiry from ${name}`;
  const text = form === "newsletter"
    ? `Subscriber: ${email}\nPage: ${page}`
    : `From: ${name} <${email}>\nPage: ${page}\nReceived: ${submittedAt}\n\n${message}`;

  try {
    await resend.emails.send({ from: "website@yourdomain.com", to: "hello@yourdomain.com", subject, text });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: "The message could not be sent right now." });
  }
}
```

Checklist for a custom endpoint:

- Accepts `OPTIONS` preflight and returns the CORS headers (`Access-Control-Allow-Origin` = your domain, or `*`; `Access-Control-Allow-Headers: Content-Type, Accept`; `Access-Control-Allow-Methods: POST, OPTIONS`).
- Accepts JSON `POST` bodies.
- Returns a 2xx status on success (optionally `{"ok": true}`).
- Returns a non-2xx status with `{"error": "…"}` or `{"message": "…"}` for problems you want the visitor to see.
- Validates and sanitises input, rate-limits submissions, and keeps API keys in environment variables.
- **When testing from `file://`**, the browser origin is `null`; either test on your deployed HTTPS domain or temporarily allow `*` while testing. Remove the wildcard before going live.

---

## 5. Test it for real

The automated QA suite verifies the form logic against **intercepted mock endpoints** (loading, success, 500 error, 200 `{success:false}`, empty 503, network failure, timeout). It never sends data to a live service:

```bash
npm run test:file
```

After you connect your endpoint, do a manual live test:

1. Open the **deployed** site (or a local server, depending on your endpoint's CORS policy).
2. Submit the contact form with your own email and confirm:
   - the button shows the sending label and is disabled while waiting,
   - a success message appears and the fields clear,
   - the enquiry arrives in your inbox/dashboard.
3. Submit the newsletter form and confirm the subscription reaches your list/provider.
4. Temporarily break the endpoint URL (or use the provider dashboard to simulate an error) and confirm the visitor sees a clear error and their text is kept.

If nothing arrives:

- Open DevTools → **Network** and inspect the `OPTIONS` and `POST` requests. A failed preflight or a CORS error usually means the endpoint URL is wrong or the provider doesn't allow your origin.
- Check the **Console** for the browser's explanation.
- Confirm your provider account is active and the form ID belongs to the right form.

---

## 6. Spam and privacy

- The template does not include a CAPTCHA by design (it would require third-party scripts and keys). Use the spam protection offered by your form provider (honeypot, reCAPTCHA, hCaptcha, Cloudflare Turnstile), or add verification in your custom endpoint. Any site key for a CAPTCHA is public, but the **secret key must stay server-side**.
- Update `contact.privacyNote` so it accurately describes what you do with submissions, and link to your privacy policy if required in your jurisdiction.
- Avoid putting sensitive personal data (passport numbers, payment details) in these forms; collect only what you need to reply.
- Form submissions go directly from the visitor's browser to the endpoint you configure; the template itself stores nothing and has no analytics or tracking.
