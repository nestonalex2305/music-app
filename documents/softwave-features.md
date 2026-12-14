# Softwave: what is built

Softwave brings artists, fans and people booking live music into one web app.

**Status on 14 December 2026:** live at
<https://softwave-5uot.onrender.com>. The custom address
`softwave.pulse-cares.com` is not connected yet. The free hosting plan sleeps
when idle, so the first visit can take a minute. The screenshots below were taken
from a local copy. Its names, prices and bookings are sample or test data, and
some of the profiles shown exist only on that local copy.

## Contents

1. [Home page](#1-home-page)
2. [Fans](#2-fans)
3. [Events and booking](#3-events-and-booking)
4. [Artists and orchestras](#4-artists-and-orchestras)
5. [Accounts](#5-accounts)
6. [Original prototype](#6-original-prototype)
7. [Not built yet](#7-not-built-yet)
8. [Technology and deployment](#8-technology-and-deployment)

## 1. Home page

- No sign-up needed to look around.
- Visitors pick languages (Tamil, Telugu, Hindi) and styles (folk, melody,
  cinema songs, devotional) to find artists.
- Three entry points: Artists, Events and Fans.

![Home page with interest filters, artists and the three experiences](screenshots/01-home.jpg)

Choosing an artist plays their videos on the same page.

![Tamil selected, with a Tamil song video playing on the home page](screenshots/02-watch-artist.jpg)

## 2. Fans

### Artist profile

Photo, tagline, biography, performance videos and releases. Fans can follow an
artist and save tracks to a library.

![Artist profile with performance videos](screenshots/03-artist-profile.jpg)

### Discover

Search artists and orchestras by name, city and style.

![Discover artists page](screenshots/04-discover-artists.jpg)

## 3. Events and booking

### Find performers

Orchestra cards show city, ensemble size, languages, styles and starting price.
They can be sorted by followers or by lowest price.

![Orchestra search results](screenshots/05-find-orchestras.jpg)

### Orchestra profile and enquiry

Visitors watch performances and send an enquiry with the date, city, guest
count, music preference and budget.

![Orchestra profile with the booking enquiry form](screenshots/06-orchestra-profile.jpg)

### Compare

Three to five orchestras side by side.

![Comparison table of three orchestras](screenshots/07-compare.jpg)

### From enquiry to confirmed date

**Step 1.** The orchestra receives the enquiry and writes a quote, or asks for
more details, or declines.

![Orchestra's enquiry screen with the quote form](screenshots/11-enquiry-quote-form.jpg)

**Step 2.** The customer accepts the quote, asks for changes or cancels.

![Customer's booking with a quote to accept](screenshots/12-customer-quote.jpg)

**Step 3.** The orchestra confirms. The date is then locked and every step is
recorded in the booking activity. No payment is collected.

![Confirmed booking with its activity history](screenshots/13-confirmed.jpg)

## 4. Artists and orchestras

### My studio

A dashboard for each profile: what to improve next, new enquiries, followers
and portfolio.

![Studio dashboard for an orchestra](screenshots/09-studio.jpg)

### Profiles and content

One account can manage several artist and orchestra profiles:

- publish or unpublish a profile;
- add photos and performance videos by pasting HTTPS links;
- add releases and track names (artists);
- block dates when unavailable (orchestras).

![Profiles and content page](screenshots/10-profiles-content.jpg)

## 5. Accounts

- Registration and sign-in with server-side sessions.
- A guest account is created automatically the first time a visitor does
  something that has to be saved.
- An invite code can be required for registration during a trial.

![Create account screen](screenshots/08-sign-up.jpg)

## 6. Original prototype

The **Demo** button opens the earlier interactive prototype, with views for
artists, fans, music directors, event organisers, venues, brands and sales.
Its figures are simulated and stay in the browser.

![Prototype artist overview](screenshots/14-prototype.jpg)

## 7. Not built yet

- Payments and payouts
- Email verification, password reset and email notifications
- Identity verification of artists and orchestras
- File uploads and production music streaming
- Moderation, privacy notice and terms of use

## 8. Technology and deployment

| Part | Used |
| --- | --- |
| Web app | React, TypeScript, Vite |
| API | Node.js, Express |
| Database | PostgreSQL with Prisma |
| Hosting | One Render service, database on Supabase |

Setup steps are in the [project README](../README.md) and the
[Render deployment guide](render-deployment.md). Sample photos and recordings
are credited in [credits.html](../client/public/samples/credits.html).
