import 'dotenv/config';

export const env = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV ?? 'development',
  sessionCookieName: 'softwave_session',
  // When set, creating an account requires this code. Leave empty to open registration.
  inviteCode: (process.env.INVITE_CODE ?? '').trim(),
  // Accounts with these emails are administrators. Applied when the server starts.
  adminEmails: (process.env.ADMIN_EMAILS ?? '').split(',').map((email) => email.trim().toLowerCase()).filter(Boolean),
  // Number of reverse proxies in front of the app, so rate limits see the visitor's address.
  trustProxyHops: Number(process.env.TRUST_PROXY_HOPS ?? 0),
  // Render sets this to the service's own *.onrender.com address.
  serviceUrl: process.env.RENDER_EXTERNAL_URL ?? '',
  // Supabase Storage holds uploaded photos and videos. Uploading is off until both are set.
  supabaseUrl: (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, ''),
  supabaseKey: (process.env.SUPABASE_SECRET_KEY ?? '').trim(),
  supabaseBucket: (process.env.SUPABASE_BUCKET ?? '').trim() || 'softwave-media',
  // Email goes through Resend's HTTPS API (Render's free plan blocks SMTP). Off until the key is set.
  resendApiKey: (process.env.RESEND_API_KEY ?? '').trim(),
  emailFrom: (process.env.EMAIL_FROM ?? '').trim() || 'Softwave <no-reply@pulse-cares.com>',
  emailReplyTo: (process.env.EMAIL_REPLY_TO ?? '').trim(),
  // Address of the web app, used for the links inside emails.
  appUrl: `${(process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').replace(/\/+$/, '')}${process.env.BASE_PATH ?? '/music-app/'}`,
};
