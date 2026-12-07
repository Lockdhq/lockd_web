import { existsSync, mkdirSync, readFileSync, appendFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Redis } from '@upstash/redis';

/**
 * Waitlist storage.
 *  - Production (Vercel): Upstash Redis, via the env vars the Marketplace
 *    integration injects. Serverless functions have no durable disk, so a file
 *    cannot hold signups there.
 *  - Local dev (no Redis env vars): append-only JSON Lines file in /data.
 */
const env = { ...process.env, ...import.meta.env } as Record<string, string | undefined>;
const REDIS_URL = env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL;
const REDIS_TOKEN = env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN;
const redis = REDIS_URL && REDIS_TOKEN ? new Redis({ url: REDIS_URL, token: REDIS_TOKEN }) : null;
const SET_KEY = 'waitlist:emails';
const LOG_KEY = 'waitlist:log';

const DATA_DIR = fileURLToPath(new URL('../../data', import.meta.url));
const WAITLIST_FILE = `${DATA_DIR}/waitlist.jsonl`;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && EMAIL_RE.test(value);
}

function readEmails(): Set<string> {
  if (!existsSync(WAITLIST_FILE)) return new Set();
  const lines = readFileSync(WAITLIST_FILE, 'utf8').split('\n').filter(Boolean);
  const emails = new Set<string>();
  for (const line of lines) {
    try {
      const entry = JSON.parse(line);
      if (typeof entry.email === 'string') emails.add(entry.email);
    } catch {
      // skip malformed line
    }
  }
  return emails;
}

export type AddResult = 'added' | 'duplicate';

/** Adds an email to the waitlist. Idempotent — a repeat email is not an error. */
export async function addToWaitlist(rawEmail: string): Promise<AddResult> {
  const email = rawEmail.trim().toLowerCase();

  if (redis) {
    const added = await redis.sadd(SET_KEY, email);
    if (added === 0) return 'duplicate';
    await redis.rpush(LOG_KEY, JSON.stringify({ email, createdAt: new Date().toISOString() }));
    return 'added';
  }

  const existing = readEmails();
  if (existing.has(email)) return 'duplicate';

  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  const entry = { email, createdAt: new Date().toISOString() };
  appendFileSync(WAITLIST_FILE, `${JSON.stringify(entry)}\n`, 'utf8');
  return 'added';
}
