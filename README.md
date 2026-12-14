# Softwave

Softwave has two experiences: an account-backed artist, fan, and orchestra
workspace, plus the original interactive local prototype.

## Run the account-backed app

1. Install dependencies:
```powershell
npm install
```

2. Create a PostgreSQL database and copy `server\.env.example` to
   `server\.env`. Set `DATABASE_URL` to that development database. The Prisma
   datasource manages only the `music` schema.

3. Apply the checked-in migration to that development database, then generate
   the Prisma client:
```powershell
npm exec --workspace=server -- prisma migrate deploy --schema prisma/schema.prisma
npm exec --workspace=server -- prisma generate --schema prisma/schema.prisma
```

4. Start the API and client in separate terminals:
```powershell
npm run dev:server
npm run dev:client
```

Open the Vite URL (normally `http://localhost:5173`). The API listens on
`http://localhost:4000`; set `CLIENT_ORIGIN` in `server\.env` if the client
uses a different origin. The migration has been generated and validated but
has not been applied to any database from this workspace.

## Three experiences

Visitors need no username or password to browse, follow or save: the first of
these that has to be stored creates a guest account for that browser. Sending a
booking enquiry needs a registered account. Otherwise signing in is optional and keeps your
profiles across devices. The account-backed app opens on a home screen with Artists (studio, enquiries,
profiles and content), Events (find, compare and book) and Fans (discover and
library). Profiles accept a tagline and pasted HTTPS photo links. Test data may
use local pictures in `client/public/samples/`, which Git ignores; some are
Creative Commons and need the credits listed in that folder.

## Working account-backed features

- Register and sign in with persistent server-side sessions.
- Create, edit, publish, and unpublish individual artist and orchestra profiles.
- Discover and search published profiles; follow artists or orchestras.
- Add live performances with an uploaded video or a hosted HTTPS link, and
  manage their publication state. Uploading photos and videos needs Supabase
  Storage (see the deployment guide).
- Create artist releases and track metadata, publish or unpublish releases, and
  save published tracks to a fan library.
- Shortlist up to five orchestras for comparison.
- Send family-event enquiries, submit quote revisions, accept a quote, and
  confirm the date as an orchestra manager. Enquiries do not reserve a date;
  final confirmation creates the date lock.
- Ask for and reply with more enquiry details, request quote changes, cancel a
  booking with a reason (releasing the date), and mark an event completed.
- Mark orchestra dates unavailable and remove those blocks.
- With a Resend API key: password reset, email address confirmation and booking
  notification emails (see the deployment guide).
- Report a page or video. Administrators (`ADMIN_EMAILS`) review reports, mark
  performers as verified, and hide pages, videos or releases.

The database schema and generated SQL migration are under `server\prisma`.
No migration has been applied; configure and verify a development database
before running the migration commands.

## Local prototype

The existing **Demo** button opens the broader localStorage-backed prototype.
Its Artist, Fan, Music Director, Event Organiser, Venue, Brand, Sales / BD, and
Admin workspaces include dashboard concepts, sample catalog and rights
checklists, earnings and membership examples, a simulated store/cart and
ticketing, venue-booking concepts, campaign briefs, onboarding, analytics,
and the optional AI Studio. Demo actions stay in browser storage and do not
affect the account-backed database.

## Boundaries

- Audio files cannot be uploaded yet.
- Payments, payouts and production music streaming are not implemented. A
  performer's "Verified" mark is a manual decision by an administrator, not an
  identity check.
- The account-backed product is a development slice, not a production
  marketplace; use test data and a development database only.
- The prototype AI Studio plays a synthesized tone and exports a text prompt,
  not generated music.

## Build

```powershell
npm run build
```

The repository's GitHub Pages workflow still deploys only the static client
prototype; it does not deploy the API or database.
