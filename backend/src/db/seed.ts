/* CLI: npm run seed  — idempotent sample data + initial admin. */
import { createDatabase } from './index.ts';
import { migrateUp } from './migrate.ts';
import { hashPassword } from '../lib/crypto.ts';
import { uuid } from '../lib/crypto.ts';
import { nowIso } from '../lib/time.ts';
import { env } from '../config/env.ts';
import { logger } from '../lib/logger.ts';

const SAMPLE_SERVICES = [
  ['Influencer Marketing', 'Creator-first campaigns shaped around your audience, goals and culture.', '01'],
  ['Brand Collaborations', 'Relevant partnerships that feel natural to creators and credible to communities.', '02'],
  ['Creator Management', 'Strategy, opportunities and day-to-day support built for long-term creator growth.', '03'],
  ['PR & Product Campaigns', 'High-impact product seeding and launch programs with clear creator direction.', '04'],
  [
    'Social Media Campaigns',
    'Platform-native campaign ideas designed to start conversations and earn attention.',
    '05',
  ],
  ['Content Strategy', 'Creative systems that turn insight into memorable content across every touchpoint.', '06'],
] as const;

const SAMPLE_PORTFOLIO = [
  [
    'Bella Vita',
    'Creator-first skincare campaign',
    'Fashion + Entertainment creators',
    'Targeted creator registrations',
    '/assets/images/chahat-tewani-720.webp',
  ],
  [
    'Myntra',
    'Influencer marketing campaign',
    'Diverse creator network',
    'Engagement + creator registrations',
    '/assets/images/aishwarya-harishankar-720.webp',
  ],
  [
    'Flipkart GlamUp',
    'Creators, together in Delhi',
    'Fashion + Entertainment creators',
    'Targeted creator registrations',
    '/assets/images/kanak-khare-720.webp',
  ],
] as const;

const SAMPLE_TESTIMONIALS = [
  [
    'A. Sharma',
    'Brand Manager',
    'Bella Vita',
    'MSM turned our brief into a creator-led campaign that actually performed.',
    5,
  ],
  ['R. Mehta', 'Marketing Lead', 'Myntra', 'The team understands culture, not just metrics. Repeat partners.', 5],
] as const;

const SAMPLE_TEAM = [
  [
    'Mahesh Kumar',
    'Founder & Creative Lead',
    'Mahesh founded MSM Entertainment with a simple belief: the strongest brand partnerships begin with the right human connection.',
    '/assets/images/founder-mahesh-720.webp',
    'business@msm-e.com',
    0,
  ],
] as const;

const SAMPLE_POSTS = [
  [
    'meet-mahesh-kumar-founder-of-msm-entertainment',
    'Meet Mahesh Kumar, Founder of MSM Entertainment',
    'The person behind MSM Entertainment.',
    'Mahesh Kumar',
  ],
  ['msm-creatives-is-here', 'MSM Creatives Is Here', 'Introducing MSM Creatives.', 'MSM Entertainment'],
  [
    'msm-entertainment-welcomes-ayan-khan-as-creator-coordinator',
    'MSM Entertainment Welcomes Ayan Khan as Creator Coordinator',
    'Ayan Khan joins the team.',
    'MSM Entertainment',
  ],
  [
    'msm-entertainment-welcomes-vishwajeet-pramanik-as-creator-relations-associate',
    'MSM Entertainment Welcomes Vishwajeet Pramanik as Creator Relations Associate',
    'Vishwajeet Pramanik joins the team.',
    'MSM Entertainment',
  ],
] as const;

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function main() {
  const db = createDatabase();
  await migrateUp(db);
  const ts = nowIso();

  // ---- initial admin ----
  const adminEmail = env.ADMIN_EMAIL.toLowerCase();
  const exists = await db.get('SELECT id FROM users WHERE email = ?', [adminEmail]);
  if (!exists) {
    if (env.isProduction && (env.ADMIN_PASSWORD === 'ChangeMe!Admin123' || env.ADMIN_PASSWORD.length < 12)) {
      throw new Error('Refusing to seed admin with default/weak ADMIN_PASSWORD in production.');
    }
    const passwordHash = await hashPassword(env.ADMIN_PASSWORD);
    await db.run(
      'INSERT INTO users (id, email, name, password_hash, role, disabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?)',
      [uuid(), adminEmail, env.ADMIN_NAME, passwordHash, 'admin', ts, ts],
    );
    logger.info('seeded initial admin', { email: adminEmail });
  }

  // ---- services (skip if table already has rows) ----
  if ((await count(db, 'services')) === 0) {
    let pos = 0;
    for (const [title, description] of SAMPLE_SERVICES) {
      await db.run(
        'INSERT INTO services (id, slug, title, description, icon, position, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)',
        [uuid(), slugify(title), title, description, null, pos++, ts, ts],
      );
    }
    logger.info('seeded services', { count: SAMPLE_SERVICES.length });
  }

  if ((await count(db, 'portfolio_items')) === 0) {
    let pos = 0;
    for (const [brand, title, category, summary, image] of SAMPLE_PORTFOLIO) {
      await db.run(
        `INSERT INTO portfolio_items (id, slug, title, brand, category, summary, body, image_url, image_alt, results, position, published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, '[]', ?, 1, ?, ?)`,
        [
          uuid(),
          slugify(brand + '-' + title),
          title,
          brand,
          category,
          summary,
          image,
          `${brand} campaign`,
          pos++,
          ts,
          ts,
        ],
      );
    }
    logger.info('seeded portfolio', { count: SAMPLE_PORTFOLIO.length });
  }

  if ((await count(db, 'testimonials')) === 0) {
    let pos = 0;
    for (const [name, role, company, quote, rating] of SAMPLE_TESTIMONIALS) {
      await db.run(
        'INSERT INTO testimonials (id, author_name, author_role, author_company, quote, avatar_url, rating, position, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, 1, ?, ?)',
        [uuid(), name, role, company, quote, rating, pos++, ts, ts],
      );
    }
    logger.info('seeded testimonials', { count: SAMPLE_TESTIMONIALS.length });
  }

  if ((await count(db, 'team_members')) === 0) {
    let pos = 0;
    for (const [name, role, bio, photo, email, position] of SAMPLE_TEAM) {
      await db.run(
        'INSERT INTO team_members (id, name, role, bio, photo_url, email, position, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)',
        [uuid(), name, role, bio, photo, email, position ?? pos++, ts, ts],
      );
    }
    logger.info('seeded team', { count: SAMPLE_TEAM.length });
  }

  if ((await count(db, 'posts')) === 0) {
    for (const [slug, title, excerpt, author] of SAMPLE_POSTS) {
      await db.run(
        "INSERT INTO posts (id, slug, title, excerpt, body, cover_image_url, author_name, status, published_at, created_at, updated_at) VALUES (?, ?, ?, ?, NULL, NULL, ?, 'published', ?, ?, ?)",
        [uuid(), slug, title, excerpt, author, ts, ts, ts],
      );
    }
    logger.info('seeded posts', { count: SAMPLE_POSTS.length });
  }

  await db.close();
  logger.info('seed complete');
}

async function count(db: ReturnType<typeof createDatabase>, table: string): Promise<number> {
  const r = await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`);
  return Number(r?.n ?? 0);
}

main().catch((err) => {
  logger.error('seed failed', { err: err instanceof Error ? err.message : String(err) });
  process.exit(1);
});
