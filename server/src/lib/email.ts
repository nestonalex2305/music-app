import { env } from '../config/env.js';

export type Email = {
  to: string;
  subject: string;
  lines: string[];
  link?: { label: string; url: string };
};

export function emailEnabled(): boolean {
  return Boolean(env.resendApiKey);
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

// Never throws: a failed email must not fail the action that caused it.
export async function sendEmail({ to, subject, lines, link }: Email): Promise<void> {
  if (!emailEnabled()) return;
  const text = [...lines, ...(link ? [`${link.label}: ${link.url}`] : []), 'Softwave'].join('\n\n');
  const html = [
    '<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#1c1c28">',
    ...lines.map((line) => `<p>${escapeHtml(line)}</p>`),
    link ? `<p><a href="${escapeHtml(link.url)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#5b3df5;color:#ffffff;text-decoration:none">${escapeHtml(link.label)}</a></p>` : '',
    '<p style="color:#6b6b7b">Softwave</p></div>',
  ].join('');

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: env.emailFrom,
        to: [to],
        subject,
        text,
        html,
        ...(env.emailReplyTo ? { reply_to: env.emailReplyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    // The recipient is left out of the log on purpose.
    if (!response.ok) console.error(`Email "${subject}" was rejected (${response.status}): ${(await response.text()).slice(0, 300)}`);
  } catch (error) {
    console.error(`Email "${subject}" could not be sent.`, error);
  }
}

/** Runs email work after the response, so requests are not slowed or failed by it. */
export function inBackground(work: Promise<unknown>): void {
  work.catch((error: unknown) => console.error('Email task failed.', error));
}
