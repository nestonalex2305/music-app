# Cadence (music-app prototype)

A web app for learning and practising music.

## Structure

    client/               React + TypeScript + Vite
      src/app/            app shell and routing
      src/features/       one folder per feature
      src/components/     shared UI
      src/lib/            API client, audio helpers
    server/               Node + Express + TypeScript
      prisma/             database schema and migrations
      src/modules/        one folder per API area
      src/middleware/     auth, error handling
      src/config/         environment settings

## Setup

    npm install
    copy server\.env.example server\.env    (then set DATABASE_URL)
    npm run dev:server    http://localhost:4000/api/health
    npm run dev:client    http://localhost:5173
