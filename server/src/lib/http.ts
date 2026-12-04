import type { NextFunction, Request, RequestHandler, Response } from 'express';

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

export function asyncRoute(
  handler: (request: Request, response: Response, next: NextFunction) => Promise<void>,
): RequestHandler {
  return (request, response, next) => {
    void handler(request, response, next).catch(next);
  };
}

export function objectBody(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'A JSON object is required.');
  }
  return value as Record<string, unknown>;
}

export function requiredText(
  body: Record<string, unknown>,
  key: string,
  label: string,
  maxLength: number,
): string {
  const value = body[key];
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} is required and must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function optionalText(
  body: Record<string, unknown>,
  key: string,
  label: string,
  maxLength: number,
): string {
  const value = body[key];
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    throw new HttpError(400, `${label} must be at most ${maxLength} characters.`);
  }
  return value.trim();
}

export function optionalTextList(
  body: Record<string, unknown>,
  key: string,
  label: string,
  maxItems = 20,
): string[] {
  const value = body[key];
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new HttpError(400, `${label} must be a list of at most ${maxItems} items.`);
  }
  return value.map((item) => {
    if (typeof item !== 'string' || !item.trim() || item.trim().length > 80) {
      throw new HttpError(400, `${label} entries must be non-empty text of at most 80 characters.`);
    }
    return item.trim();
  });
}

export function positiveInteger(value: unknown, label: string, maximum = 100000): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) {
    throw new HttpError(400, `${label} must be a whole number between 1 and ${maximum}.`);
  }
  return parsed;
}

export function dateOnly(value: unknown, label: string): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, `${label} must use YYYY-MM-DD format.`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, `${label} is not a valid date.`);
  }
  return date;
}
