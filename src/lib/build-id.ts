import { readFileSync } from 'fs';
import path from 'path';

/**
 * The id of the build this process is serving (`.next/BUILD_ID`, written by `next build`).
 * زئير compares the id its page was rendered with against this one to tell an installed app
 * that a newer version is on the server — the app itself never reloads on its own.
 * 'dev' when there is no production build (next dev).
 */
let cached: string | null = null;
export function buildId(): string {
  if (cached) return cached;
  try { cached = readFileSync(path.join(process.cwd(), '.next', 'BUILD_ID'), 'utf8').trim() || 'dev'; }
  catch { cached = 'dev'; }
  return cached;
}
