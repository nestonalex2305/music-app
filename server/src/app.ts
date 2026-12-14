import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { adminRouter } from './modules/admin/admin.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { bookingRouter } from './modules/bookings/bookings.routes.js';
import { musicRouter } from './modules/music/music.routes.js';
import { env } from './config/env.js';

export const app = express();

if (env.trustProxyHops > 0) app.set('trust proxy', env.trustProxyHops);

// Profile photos and performance videos are HTTPS links on other sites; blob: serves local previews.
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'media-src': ["'self'", 'blob:', 'https:'],
      // Uploads go from the browser straight to Supabase Storage.
      'connect-src': ["'self'", ...(env.supabaseUrl ? [new URL(env.supabaseUrl).origin] : [])],
    },
  },
}));
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use((request, response, next) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
  const origin = request.get('origin');
  if (isMutation && origin && origin !== env.clientOrigin && origin !== env.serviceUrl) {
    response.status(403).json({ error: 'Request origin is not allowed.' });
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);
app.use('/api', musicRouter);
app.use('/api', bookingRouter);
app.use('/api', adminRouter);

app.use('/api', (_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
});

// In a deployment the API also serves the built web app, so both share one address.
const clientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
if (env.nodeEnv === 'production' && existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist));
}

app.use((_request, response) => {
  response.status(404).json({ error: 'Page not found.' });
});

app.use((error: unknown, _request: express.Request, response: express.Response, next: express.NextFunction) => {
  if (response.headersSent) {
    next(error);
    return;
  }
  if (error instanceof Error) console.error(error);
  const status = typeof error === 'object' && error !== null && 'status' in error
    ? Number(error.status)
    : 500;
  const message = status >= 400 && status < 500 && error instanceof Error
    ? error.message
    : 'The request could not be completed.';
  response.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
});
