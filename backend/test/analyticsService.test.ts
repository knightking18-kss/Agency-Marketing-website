import { describe, it, expect } from 'vitest';
import { AnalyticsService } from '../src/services/analyticsService.ts';
import { makeDb } from './helpers.ts';

describe('AnalyticsService', () => {
  it('tracks and summarizes', async () => {
    const db = await makeDb();
    const svc = new AnalyticsService(db);
    await svc.track({
      name: 'cta_click',
      path: '/home?x=1',
      props: { label: 'Start', email: 'pii@x.com', name: 'secret' },
    });
    await svc.track({ name: 'form_submission', path: '/contact', props: { source: 'contact' } });
    await svc.track({ name: 'form_submission', path: '/contact' });

    const s = await svc.summary();
    expect(s.totals.total).toBe(3);
    const form = s.countsByName.find((c) => c.name === 'form_submission');
    expect(form?.count).toBe(2);
  });

  it('strips PII keys and query strings from path', async () => {
    const db = await makeDb();
    const svc = new AnalyticsService(db);
    await svc.track({
      name: 'page_view',
      path: '/x?email=a@b.com#frag',
      props: { email: 'a@b.com', phone: '1', ok: 'fine' },
    });
    const rows = await db.query<{ props: string; path: string }>('SELECT props, path FROM analytics_events');
    const props = JSON.parse(rows[0]!.props);
    expect(props).not.toHaveProperty('email');
    expect(props).not.toHaveProperty('phone');
    expect(props.ok).toBe('fine');
    expect(rows[0]!.path).toBe('/x');
  });

  it('sanitizes event names', async () => {
    const db = await makeDb();
    const svc = new AnalyticsService(db);
    await svc.track({ name: 'Weird Name!!' });
    const rows = await db.query<{ name: string }>('SELECT name FROM analytics_events');
    expect(rows[0]!.name.startsWith('custom.')).toBe(true);
  });
});
