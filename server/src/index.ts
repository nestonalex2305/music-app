import { app } from './app.js';
import { env } from './config/env.js';
import { syncAdmins } from './modules/admin/admins.js';

// The app still serves visitors if this fails; only the admin screen is affected.
syncAdmins().catch((error: unknown) => console.error('Could not apply ADMIN_EMAILS.', error));

app.listen(env.port, () => {
  console.log(`API listening on http://localhost:${env.port}`);
});
