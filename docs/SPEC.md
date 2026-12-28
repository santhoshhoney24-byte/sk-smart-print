# SK Smart Print: Project Spec

A web app where customers upload a document, choose print options, preview the result and send a print request. The shop admin reviews the requests in an admin page. Accepting a request opens the browser's standard print dialog, with the customer's settings applied as far as the browser allows.

---

## 1. Goals

- Customers submit print requests from any device, with no login.
- Customers see a preview of how the print will look before sending.
- The admin sees every request, opens its details and accepts or rejects it.
- Accepting a request loads the document, with the chosen settings applied, into the browser print dialog on the admin's computer. The admin picks the printer there.

**Non-goals (v1):** online payment, customer accounts, silent or automatic printing, native printer drivers.

---

## 2. User flows

### Customer
1. Open the public page.
2. Enter name and phone number (optional: notes).
3. Upload a file (PDF, JPG, PNG, WEBP).
4. Choose print options (see §5).
5. Check the live preview.
6. Submit. The page shows a **token number** (for example `SK-0042`) to quote at the shop.

### Admin
1. Log in at `/admin`.
2. See the list of requests, newest first, filtered by status.
3. Open a request to see the customer details, settings, file preview and download link.
4. Click **Accept & Print**:
   - The status changes to `accepted`.
   - The document is rendered into a print-only view with the settings applied.
   - The browser print dialog opens (`window.print()`). The admin picks the printer and prints.
5. After the dialog closes, the admin confirms **Printed** or **Print again**. The status becomes `printed` only on confirmation (not automatically, because the browser can't tell whether the user cancelled).
6. **Reject** (with an optional reason) is also available.

---

## 3. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router, TypeScript)** | One project for the frontend and the API routes. Deploys to Vercel with no configuration. |
| Hosting | **Vercel** | Frontend and backend in one deployment. |
| Database | **MongoDB Atlas (free tier)** with the official `mongodb` driver or Mongoose | Print requests are self-contained documents with flexible settings. The free tier is enough. |
| File storage | **Vercel Blob** | Vercel functions limit request bodies to about 4.5 MB, so files must go straight to storage from the browser. |
| Admin auth | **Auth.js (credentials)** or a signed cookie using `jose` | Single admin user. The password hash is kept in an environment variable. |
| Styling | **Tailwind CSS** | Matches the existing prototype. |
| PDF preview and render | **`pdfjs-dist`** | Renders pages to canvas, which gives control over page range, grayscale and layout. |
| PDF manipulation (optional) | **`pdf-lib`** | Page extraction or merging if needed. |
| Validation | **Zod** | Shared schemas for client and server. |
| Live updates in admin | Polling (every 5–10 s) | Simple and works on serverless. WebSockets aren't supported on Vercel functions. |

MongoDB is a good fit, so there's no need to switch to SQL. The data is one main collection with no complex joins.

---

## 4. Architecture

```
Customer browser ── upload file ──▶ Vercel Blob  (direct client upload)
        │
        └─ POST /api/requests (metadata + blob URL) ──▶ Next.js API ──▶ MongoDB Atlas
                                                                 ▲
Admin browser ── GET /api/admin/requests ────────────────────────┘
        │
        └─ Accept ▶ PATCH status ▶ fetch file ▶ render print view ▶ window.print() ▶ printer
```

All printing happens in the admin's browser, so no print server or agent is needed.

---

## 5. Print options

| Option | Values | How it is applied at print time |
|---|---|---|
| Copies | 1–99 | The print view repeats the document N times (collated). The admin should keep the dialog's own copies at 1. |
| Color mode | Color / B&W | CSS `filter: grayscale(1)` on rendered pages. |
| Paper size | A4, A3, A5, Letter, Legal | `@page { size: ... }` |
| Orientation | Portrait / Landscape / Auto | `@page { size: A4 landscape }` |
| Page range | All, or e.g. `1-3,5` | Only those pages are rendered. |
| Pages per sheet | 1, 2, 4 | The print view lays pages out in a grid. |
| Scale / fit | Fit to page / Actual size | CSS sizing of the rendered pages. |
| Sides | Single / Double | **Not controllable from the browser.** It is shown to the admin as an instruction. |
| Notes | Free text | Shown to the admin only. |

### Browser limits to design around
- The browser can't pre-select the printer, silently print or force duplex, so the admin sets those in the dialog.
- The admin details screen shows a **settings checklist** ("Set in dialog: Double-sided, Color") next to the Print button, covering anything the page can't apply itself.
- Chrome or Edge on desktop is the supported admin browser.

---

## 6. Data model (MongoDB)

Collection `printRequests`:

```ts
{
  _id: ObjectId,
  token: "SK-0042",              // human-friendly, unique, sequential (counter collection)
  customer: { name: string, phone: string },
  file: {
    url: string,                 // Vercel Blob URL
    pathname: string,
    originalName: string,
    mimeType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp",
    sizeBytes: number,
    pageCount: number | null
  },
  options: {
    copies: number,
    colorMode: "color" | "bw",
    paperSize: "A4" | "A3" | "A5" | "Letter" | "Legal",
    orientation: "portrait" | "landscape" | "auto",
    pageRange: string | null,
    pagesPerSheet: 1 | 2 | 4,
    fit: "fit" | "actual",
    sides: "single" | "double",
    notes: string | null
  },
  status: "pending" | "accepted" | "printed" | "rejected",
  rejectReason: string | null,
  createdAt: Date,
  acceptedAt: Date | null,
  printedAt: Date | null,
  expiresAt: Date                // TTL index: auto-delete after N days
}
```

Indexes: `{ status: 1, createdAt: -1 }`, unique `{ token: 1 }`, TTL on `expiresAt`.
A separate `counters` collection issues the sequential token numbers.

---

## 7. Pages and API routes

### Pages
| Route | Purpose |
|---|---|
| `/` | Customer upload form, options and live preview |
| `/submitted/[token]` | Confirmation with the token number |
| `/admin/login` | Admin login |
| `/admin` | Request list with filters (pending, accepted, printed, rejected) and search by token or name |
| `/admin/requests/[id]` | Details, preview, Accept & Print, Reject, Mark Printed |

### API routes
| Method and route | Auth | Purpose |
|---|---|---|
| `POST /api/upload` | public (rate limited) | Issues a Vercel Blob client-upload token after checking type and size |
| `POST /api/requests` | public (rate limited) | Validates and creates a request |
| `GET /api/admin/requests` | admin | List, with `status` and `q` query params |
| `GET /api/admin/requests/:id` | admin | Single request |
| `PATCH /api/admin/requests/:id` | admin | Change status (`accepted`, `printed`, `rejected`) |
| `DELETE /api/admin/requests/:id` | admin | Delete the request and its blob |
| `POST /api/admin/login` and `/logout` | n/a | Session handling |

---

## 8. Print view implementation notes

- The admin page fetches the file as a blob and renders it into a hidden `#print-area` (pdf.js pages drawn to canvases, or `<img>` for images). This keeps it same-origin, which avoids the problems of printing a cross-origin PDF iframe.
- Wait for all pages and images to finish rendering before calling `window.print()`.
- A `@media print` stylesheet hides everything except `#print-area`.
- `@page` carries the paper size and orientation. Margins are set to `0` or a small fixed value.
- Colour mode is applied as a grayscale filter. Add `print-color-adjust: exact`.
- The customer preview uses the same render function as the admin print view, so what the customer sees matches what gets printed.

---

## 9. Security and privacy

- **Admin routes** are protected by middleware. Passwords are hashed with bcrypt or argon2. Cookies are `httpOnly`, `secure` and `sameSite`.
- **Uploads** are limited by type (checked by MIME and extension) and size (for example 25 MB). Validation happens in the token-issuing route.
- **File privacy:** documents may be personal (IDs, forms). Use Blob URLs that can't be guessed. Serve files to the admin through an authenticated route (or signed URLs) and never list them publicly.
- **Retention:** a TTL index plus a scheduled Vercel Cron job deletes requests and their blobs after N days (suggested: 7).
- **Abuse control:** rate limit the public endpoints (for example Upstash Ratelimit, which has a free tier) and optionally add a CAPTCHA (Cloudflare Turnstile).
- **Secrets** live in Vercel environment variables, never in the repo: `MONGODB_URI`, `BLOB_READ_WRITE_TOKEN`, `ADMIN_PASSWORD_HASH`, `AUTH_SECRET`.

---

## 10. Milestones

1. **Project setup:** Next.js, Tailwind, Atlas connection, deploy a blank app to Vercel.
2. **Customer flow:** upload to Blob, options form, shared render function, live preview, submit and token page.
3. **Admin flow:** login, request list, details page, Accept & Print, Mark Printed and Reject.
4. **Print fidelity:** copies, page range, pages per sheet, paper size and orientation, B&W. Test on the real shop printer.
5. **Hardening:** rate limiting, retention cron, error states, mobile layout.
6. **Optional later:** Word to PDF conversion, price estimate, SMS or WhatsApp "ready" notification, QR code for the shop counter.

---

## 11. Open questions

- **Word files (.doc, .docx):** browsers can't render them. For v1, accept PDF and images only and ask customers to export to PDF. Server-side conversion needs an external service, because Vercel functions can't run LibreOffice.
- **Payment or price calculation:** is it needed now, or later?
- **Who gets notified of a new request?** The admin could poll the page, or get an email or push notification.
- **Retention period** for uploaded files.
- **Language:** English only, or also a regional language for the customer page?
