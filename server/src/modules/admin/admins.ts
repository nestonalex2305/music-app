import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';

/**
 * Makes ADMIN_EMAILS the whole list of administrators. It only picks up accounts that
 * already exist: sign-up does not verify email yet, so granting the role at sign-up
 * would give it to whoever registered a listed address first.
 */
export async function syncAdmins(): Promise<void> {
  const users = await prisma.user.findMany({
    where: { email: { in: env.adminEmails } },
    select: { id: true, email: true },
  });
  await prisma.$transaction([
    prisma.roleGrant.deleteMany({ where: { role: 'ADMIN', userId: { notIn: users.map((user) => user.id) } } }),
    prisma.roleGrant.createMany({
      data: users.map((user) => ({ userId: user.id, role: 'ADMIN' as const })),
      skipDuplicates: true,
    }),
  ]);
  const missing = env.adminEmails.filter((email) => !users.some((user) => user.email === email));
  if (missing.length) console.warn(`ADMIN_EMAILS: ${missing.length} address(es) have no account yet. Create the account, then restart.`);
}
