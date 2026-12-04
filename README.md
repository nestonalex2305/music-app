# Softwave prototype

An interactive, browser-based prototype of the artist-first music and live
experience platform described in the project BRD, TDD, user journey playbook,
and Wavelength persona dashboard reference.

## Run locally

```powershell
npm install
npm run dev:client
```

Open the URL printed by Vite (normally `http://localhost:5173`). The Node API
skeleton can also be started with `npm run dev:server`; it currently exposes
`http://localhost:4000/api/health`.

## Prototype surfaces

Use the **View as** switcher to explore the Artist, Fan, Music Director, Event
Organiser, Venue, Brand, Sales / BD, and Admin workspaces. The demo covers the
artist dashboard, aggregate audience insights, catalog and rights checklist,
contributor splits, transparent earnings ledger, membership tiers, store and
unified demo cart, presale ticketing, venue booking lifecycle, campaign briefs,
sales onboarding, and role-oriented analytics. The optional AI Studio preserves
the original music-generation concept.

Actions and demo records are saved to this browser's local storage. Use the
browser's site-data controls to clear the demo and restore its sample state.
The guided demo connects an artist release, a fan follow and membership checkout
to a local earnings-ledger entry. Checkout is simulated; no money moves.

## Release baseline

Git release `v0.1` is the published prototype baseline. The guided journey,
ledger wiring, Softwave rebrand and AI Studio wording refinements are the
follow-up release changes.

## Prototype limitations

This is a UI and journey prototype, not a production marketplace. It uses
sample data and browser-local state. Payment collection, payouts, escrow,
identity/KYC, user authentication, real authorization, catalog uploads,
fingerprinting, licenses, e-signatures, fulfillment, notifications, analytics
pipelines, and production music generation are not connected. Do not enter real
payment details or personal data. Production access controls and financial
invariants must be enforced by server-side services before launch.
The AI Studio's playback is a synthesized tone demo, not generated music; its
download is a text prompt brief rather than an audio file.

The static client can be built with:

```powershell
npm run build -w client
```

The repository's GitHub Pages workflow deploys the client build on pushes to
`main`.
