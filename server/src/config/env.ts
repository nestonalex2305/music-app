import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  sessionCookieName: 'softwave_session',
  // When set, creating an account requires this code. Leave empty to open registration.
  inviteCode: (process.env.INVITE_CODE ?? '').trim(),
  // Number of reverse proxies in front of the app, so rate limits see the visitor's address.
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 0),
  // Render sets this to the service's own *.onrender.com address.
  serviceUrl: process.env.RENDER_EXTERNAL_URL ?? '',
};
