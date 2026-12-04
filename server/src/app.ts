import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { authRouter } from './modules/auth/auth.routes.js';
import { bookingRouter } from './modules/bookings/bookings.routes.js';
import { musicRouter } from './modules/music/music.routes.js';
import { env } from './config/env.js';

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.clientOrigin, credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use((request, response, next) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method);
  const origin = request.get('origin');
  if (isMutation && origin && origin !== env.clientOrigin) {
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

app.use((_request, response) => {
  response.status(404).json({ error: 'API route not found.' });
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
