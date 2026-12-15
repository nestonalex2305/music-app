# Deploying Softwave to Render (softwave.pulse-cares.com)

One Render web service serves both the web app and the API. Data lives in the
`music` schema of the existing Supabase database. The settings are in
`render.yaml` at the repository root.

## 1. Prepare Supabase

Back up the database first.

In the Supabase SQL editor, check that no `music` schema exists already:

```sql
select schema_name from information_schema.schemata where schema_name = 'music';
```

If it returns a row, stop and find out what uses it. Otherwise create a login
for Softwave that cannot read your other applications' tables. Replace the
password with a long random one made of letters and digits only.

```sql
create role softwave_app login password 'REPLACE_WITH_A_LONG_RANDOM_PASSWORD';
grant softwave_app to postgres;
create schema music authorization softwave_app;
-- Needed because the first migration runs "create schema if not exists".
grant create on database postgres to softwave_app;
```

Check what `softwave_app` can see: tables that your other applications have
granted to `public` or `PUBLIC` would still be readable by it.

Do **not** add `music` to the exposed schemas in Supabase's Data API settings.
Softwave's tables have no row-level security, because only its own server is
meant to reach them.

## 2. Build the connection string

In Supabase, open **Connect** and copy the **Session pooler** string (port
5432). Render cannot use the direct connection unless your project has IPv4
enabled. Change the user and password, and keep `schema=music`:

```
postgresql://softwave_app.PROJECT_REF:PASSWORD@POOLER_HOST:5432/postgres?schema=music&connection_limit=5&sslmode=require
```

`schema=music` keeps Prisma's migration history inside `music`, away from any
other application's history in `public`.

## 3. Create the Render service

1. Render dashboard: **New > Blueprint**, choose the `music-app` repository and
   the branch `feature/softwave-phase1`.
2. When asked, enter `DATABASE_URL` (from step 2) and `INVITE_CODE` (any phrase
   you will share with trial users). Enter these only in Render.
3. Apply. The first start runs the database migrations, then the app.
4. Check that `https://<service>.onrender.com/api/health` shows
   `{"status":"ok"}`.

The Blueprint uses the free plan in Singapore. Change `plan` or `region` in
`render.yaml` first if you want something else; pick the region closest to your
Supabase project. Free services sleep when idle, so the first visit is slow.

Automatic deploys are off. After pushing a change, use **Manual Deploy**.

## 4. Point the subdomain

1. In the service, open **Settings > Custom Domains**. The Blueprint adds
   `softwave.pulse-cares.com`.
2. At the DNS provider for `pulse-cares.com`, add a `CNAME` record named
   `softwave` with the target Render shows.
3. Wait for Render to verify it and issue the HTTPS certificate.

Sign-in works on both the subdomain and the `onrender.com` address.

## 5. After the first deploy

- Register your own account with the invite code. Do not copy the local test
  accounts or their shared password to this database.
- Add your profiles. Sample photos are not in Git, so cards show coloured
  placeholders until you paste links to real photos.
- Check the sign-in attempt limit counts each visitor separately: in the browser
  developer tools, compare the `RateLimit-Remaining` header of a failed sign-in
  on two different networks. If they share one count, raise `TRUST_PROXY_HOPS`.

## Turning on photo, video and song uploads

Uploaded files are kept in Supabase Storage, because Render's free disk is
erased on every restart. Until these steps are done, the app only accepts
pasted links.

1. In Supabase, open **Storage > New bucket**. Name it `softwave-media` and turn
   **Public bucket** on. Under the additional settings, limit the file size to
   50 MB and the allowed MIME types to
   `image/jpeg, image/png, image/webp, video/mp4, video/webm, audio/mpeg, audio/mp4, audio/x-m4a`.
   (A bucket made before songs were added needs the three `audio/` types added
   under its settings.)
2. Open **Project Settings > API Keys** and copy a **secret** key (or the legacy
   `service_role` key). It can read and write everything in the project, so
   enter it only in Render. Also copy the **Project URL**.
3. In Render, open **Environment** and add `SUPABASE_URL` (the project URL,
   `https://PROJECT_REF.supabase.co`) and `SUPABASE_SECRET_KEY`.
4. Use **Manual Deploy**.

Only signed-in accounts can upload, to profiles they manage. Photos are limited
to 5 MB, songs (MP3 or M4A) to 20 MB and videos to 50 MB. Anyone with a file's link can open it, including
files on unpublished profiles. Replaced photos and videos are not deleted, so check the
bucket's size now and then: the Supabase free plan includes 1 GB of storage.

## Turning on email

Password reset, address confirmation and booking emails are sent through
[Resend](https://resend.com), because Render's free plan blocks SMTP. Until the
key is set, nothing is sent and the app hides these features.

1. In Resend, add the domain `pulse-cares.com`, add the DNS records it shows,
   and wait for **Verified**.
2. Under **API Keys**, create a key with **Sending access** only.
3. In Render, open **Environment**, add `RESEND_API_KEY`, then **Manual Deploy**.

Mail comes from `Softwave <no-reply@pulse-cares.com>`. Set `EMAIL_FROM` to change
that, and `EMAIL_REPLY_TO` if replies should reach a mailbox. Booking emails go
only to confirmed addresses; accounts made before this was switched on see a
banner offering to send the confirmation link. Resend limits how many emails a
free account can send per day, so check the current limit before a launch.

## Choosing administrators

Administrators get an **Admin** button for reviewing reports, marking performers
as verified, and hiding pages, videos or releases.

1. Create the account in the app first, with its own password. Administrator
   access does not check that the address was confirmed, so never list one
   before you have registered it.
2. In Render, open **Environment**, set `ADMIN_EMAILS` to that email
   (comma-separated for more than one), then use **Manual Deploy**.
3. Sign in with that account and check that **Admin** appears.

The setting is the whole list: it is applied each time the server starts, and an
address you remove loses access.

Hiding a page removes it from Softwave and blocks new enquiries, quotes and
confirmations. It does not delete anything, and an uploaded file still opens for
anyone who has its direct link. To remove a file, delete it in Supabase Storage.

## Opening it to everyone

Delete the `INVITE_CODE` value in Render and redeploy. Before doing that, note
that there is no privacy notice or terms of use yet, that password reset works
only once email is turned on, and that reports are only seen when an administrator signs in.

## Rolling back

Use Render's **Rollback** to return to an earlier deploy. To remove Softwave's
data entirely: `drop schema music cascade;` (this cannot be undone).
