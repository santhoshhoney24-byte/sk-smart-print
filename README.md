# SK Smart Print

Customers upload a file, pick print options and send a request. The admin reviews
requests and prints them from the browser print dialog.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in `MONGODB_URI`, `BLOB_READ_WRITE_TOKEN`, `AUTH_SECRET`.
3. **Create the admin password hash** (the password is never stored or sent anywhere):
   ```
   npm run hash-password
   ```
   It prints a bcrypt hash and a `mongosh` command. Run that command, or in Atlas open
   database `sk_smart_print` > collection `adminAuth` and add:
   ```json
   { "_id": "admin", "passwordHash": "<the hash>", "pwdVersion": 1 }
   ```
4. `npm run dev`, then open `/admin/login`.

The password can only be changed from **Admin > Settings** after signing in. There is no
"forgot password" page. If it is lost, repeat step 3 and bump `pwdVersion`.

## Pause / resume

Admin > Requests (or Settings) has a Pause / Resume switch. While paused, the customer page
shows your message and the server rejects uploads and new requests.

## Abuse protection

Per-IP, per-phone and global limits live in `src/lib/limits.ts` (override with env vars):
uploads per hour, requests per hour/day, daily upload size per IP, a cap on pending requests,
and login attempts. Counters are stored in MongoDB. Volumetric DDoS should additionally be
handled by Vercel's Firewall / WAF rate-limit rules.

## Cleanup job

`vercel.json` schedules `/api/cron/cleanup` daily at 03:00 UTC. It deletes requests past
`RETENTION_DAYS` together with their files, and deletes uploaded files older than 24 hours that
never became a request. Set `CRON_SECRET` in Vercel (Vercel Cron sends it as a bearer token); the
route refuses to run without it. To run it by hand:
`curl -H "Authorization: Bearer $CRON_SECRET" https://<your-site>/api/cron/cleanup`
