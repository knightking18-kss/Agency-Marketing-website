import type { Database } from '../db/types.ts';
import { AnalyticsRepo } from '../repositories/analyticsRepo.ts';
import { env } from '../config/env.ts';

// Keys that may carry PII; stripped before storage.
const PII_KEYS = new Set([
  'email',
  'name',
  'phone',
  'ip',
  'address',
  'userid',
  'user_id',
  'firstname',
  'lastname',
  'message',
]);
const MAX_PROPS_BYTES = 2048;
const ALLOWED_EVENT_NAMES = new Set([
  'page_view',
  'form_submission',
  'cta_click',
  'newsletter_subscribe',
  'outbound_click',
  'search',
  'custom',
]);

export interface TrackInput {
  name: string;
  path?: string | null;
  props?: Record<string, unknown>;
}

export class AnalyticsService {
  private readonly repo: AnalyticsRepo;
  constructor(db: Database) {
    this.repo = new AnalyticsRepo(db);
  }

  async track(input: TrackInput): Promise<boolean> {
    // sampling for very high traffic
    if (env.ANALYTICS_SAMPLE_RATE < 1 && Math.random() > env.ANALYTICS_SAMPLE_RATE) return false;
    const name = sanitizeName(input.name);
    const path = sanitizePath(input.path);
    const props = sanitizeProps(input.props);
    await this.repo.insert({ name, path, props });
    return true;
  }

  summary(sinceIso?: string) {
    return Promise.all([this.repo.countsByName(sinceIso), this.repo.totals(), this.repo.topPaths(10, sinceIso)]).then(
      ([countsByName, totals, topPaths]) => ({ countsByName, totals, topPaths }),
    );
  }
}

function sanitizeName(name: string): string {
  const n =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 64) || 'custom';
  return ALLOWED_EVENT_NAMES.has(n) ? n : `custom.${n}`.slice(0, 64);
}

function sanitizePath(path?: string | null): string | null {
  if (!path) return null;
  // strip query string + hash; keep path only
  const p = path.split('?')[0]!.split('#')[0]!;
  return p.slice(0, 512);
}

function sanitizeProps(props?: Record<string, unknown>): Record<string, unknown> {
  if (!props || typeof props !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(props)) {
    if (PII_KEYS.has(k.toLowerCase())) continue;
    if (v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      out[k.slice(0, 64)] = typeof v === 'string' ? v.slice(0, 256) : v;
    }
  }
  // hard cap
  if (JSON.stringify(out).length > MAX_PROPS_BYTES) return {};
  return out;
}
