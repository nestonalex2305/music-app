import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError } from './http.js';

const MB = 1024 * 1024;

// Keep these in step with the limits set on the Supabase bucket. 50 MB is the most its free plan accepts.
const TYPES: Record<string, { extension: string; maxBytes: number }> = {
  'image/jpeg': { extension: 'jpg', maxBytes: 5 * MB },
  'image/png': { extension: 'png', maxBytes: 5 * MB },
  'image/webp': { extension: 'webp', maxBytes: 5 * MB },
  'video/mp4': { extension: 'mp4', maxBytes: 50 * MB },
  'video/webm': { extension: 'webm', maxBytes: 50 * MB },
  'audio/mpeg': { extension: 'mp3', maxBytes: 20 * MB },
  'audio/mp4': { extension: 'm4a', maxBytes: 20 * MB },
  'audio/x-m4a': { extension: 'm4a', maxBytes: 20 * MB },
};

export const uploadsEnabled = Boolean(env.supabaseUrl && env.supabaseKey);

/** True for an address inside our own storage bucket, which is what an upload returns. */
export function isOwnFile(value: string): boolean {
  return uploadsEnabled && value.startsWith(`${env.supabaseUrl}/storage/v1/object/public/${env.supabaseBucket}/`);
}

/**
 * Returns a one-time address the browser can send one file to, and the address it will be
 * served from. The secret key stays on the server and the file does not pass through it.
 */
export async function createUpload(folder: string, contentType: unknown, size: unknown) {
  if (!uploadsEnabled) throw new HttpError(503, 'File upload is not set up yet. Paste a link instead.');
  const type = typeof contentType === 'string' && Object.hasOwn(TYPES, contentType) ? TYPES[contentType] : undefined;
  if (!type) throw new HttpError(400, 'Choose a JPG, PNG or WebP photo, an MP4 or WebM video, or an MP3 or M4A song.');
  if (!Number.isSafeInteger(size) || Number(size) < 1 || Number(size) > type.maxBytes) {
    throw new HttpError(400, `That file is too large. The limit is ${type.maxBytes / MB} MB.`);
  }

  const storage = `${env.supabaseUrl}/storage/v1`;
  const path = `${env.supabaseBucket}/${folder}/${randomUUID()}.${type.extension}`;
  const response = await fetch(`${storage}/object/upload/sign/${path}`, {
    method: 'POST',
    headers: { apikey: env.supabaseKey, Authorization: `Bearer ${env.supabaseKey}` },
  });
  const signed = await response.json().catch(() => ({})) as { url?: string };
  if (!response.ok || !signed.url) {
    console.error(`Upload signing failed with status ${response.status}.`, signed);
    throw new HttpError(502, 'File storage did not accept the request.');
  }
  return { uploadUrl: `${storage}${signed.url}`, publicUrl: `${storage}/object/public/${path}` };
}

/** Deletes every uploaded file in a folder. Never throws: the account is already gone. */
export async function removeFolder(folder: string): Promise<void> {
  if (!uploadsEnabled) return;
  const storage = `${env.supabaseUrl}/storage/v1/object`;
  const headers = { apikey: env.supabaseKey, Authorization: `Bearer ${env.supabaseKey}`, 'Content-Type': 'application/json' };
  try {
    for (;;) {
      const listed = await fetch(`${storage}/list/${env.supabaseBucket}`, {
        method: 'POST', headers, body: JSON.stringify({ prefix: folder, limit: 100 }),
      });
      if (!listed.ok) throw new Error(`listing answered ${listed.status}`);
      const files = await listed.json() as Array<{ name: string }>;
      if (!files.length) return;
      const removed = await fetch(`${storage}/${env.supabaseBucket}`, {
        method: 'DELETE', headers, body: JSON.stringify({ prefixes: files.map((file) => `${folder}/${file.name}`) }),
      });
      if (!removed.ok) throw new Error(`removing answered ${removed.status}`);
      if (files.length < 100) return;
    }
  } catch (error) {
    console.error(`Could not delete uploaded files in ${folder}.`, error);
  }
}

/** Deletes one uploaded file, given its public address. Files that are not ours are left alone. */
export async function removeFile(publicUrl: string | null): Promise<void> {
  const prefix = `${env.supabaseUrl}/storage/v1/object/public/${env.supabaseBucket}/`;
  if (!uploadsEnabled || !publicUrl?.startsWith(prefix)) return;
  try {
    const removed = await fetch(`${env.supabaseUrl}/storage/v1/object/${env.supabaseBucket}`, {
      method: 'DELETE',
      headers: { apikey: env.supabaseKey, Authorization: `Bearer ${env.supabaseKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: [publicUrl.slice(prefix.length)] }),
    });
    if (!removed.ok) throw new Error(`removing answered ${removed.status}`);
  } catch (error) {
    console.error('Could not delete an uploaded file.', error);
  }
}
