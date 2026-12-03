import type { Database, SqlParam } from '../db/types.ts';
import type { Service, PortfolioItem, Testimonial, TeamMember, Post, PostStatus } from '../models/index.ts';
import { nowIso } from '../lib/time.ts';
import { uuid } from '../lib/crypto.ts';

type Row = Record<string, unknown>;

const s = (v: unknown): string | null => (v === null || v === undefined ? null : String(v));
const num = (v: unknown): number => Number(v ?? 0);
const bool = (v: unknown): boolean => !!num(v);

/* ------------------------------- services ------------------------------- */

interface ServiceRow extends Row {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string | null;
  position: number;
  published: number;
  created_at: string;
  updated_at: string;
}
function mapService(r: ServiceRow): Service {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    icon: s(r.icon),
    position: num(r.position),
    published: bool(r.published),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class ServicesRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  list(includeUnpublished = false): Promise<Service[]> {
    const where = includeUnpublished ? '' : 'WHERE published = 1';
    return this.db
      .query<ServiceRow>(`SELECT * FROM services ${where} ORDER BY position ASC, created_at ASC`)
      .then((rs) => rs.map(mapService));
  }
  async findById(id: string): Promise<Service | undefined> {
    const r = await this.db.get<ServiceRow>('SELECT * FROM services WHERE id = ?', [id]);
    return r ? mapService(r) : undefined;
  }
  async findBySlug(slug: string): Promise<Service | undefined> {
    const r = await this.db.get<ServiceRow>('SELECT * FROM services WHERE slug = ?', [slug]);
    return r ? mapService(r) : undefined;
  }
  async create(input: {
    slug: string;
    title: string;
    description: string;
    icon?: string | null;
    position?: number;
    published?: boolean;
  }): Promise<Service> {
    const id = uuid();
    const ts = nowIso();
    await this.db.run(
      'INSERT INTO services (id, slug, title, description, icon, position, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [
        id,
        input.slug,
        input.title,
        input.description,
        input.icon ?? null,
        input.position ?? 0,
        input.published === false ? 0 : 1,
        ts,
        ts,
      ],
    );
    return (await this.findById(id))!;
  }
  async update(
    id: string,
    patch: Partial<{
      slug: string;
      title: string;
      description: string;
      icon: string | null;
      position: number;
      published: boolean;
    }>,
  ): Promise<Service | undefined> {
    const { sets, params } = buildUpdate(patch, {
      slug: 'slug',
      title: 'title',
      description: 'description',
      icon: 'icon',
      position: 'position',
      published: 'published',
    });
    if (!sets.length) return this.findById(id);
    sets.push('updated_at = ?');
    params.push(nowIso(), id);
    await this.db.run(`UPDATE services SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }
  async delete(id: string): Promise<boolean> {
    return (await this.db.run('DELETE FROM services WHERE id = ?', [id])).changes > 0;
  }
}

/* ------------------------------ portfolio ------------------------------- */

interface PortfolioRow extends Row {
  id: string;
  slug: string;
  title: string;
  brand: string | null;
  category: string | null;
  summary: string | null;
  body: string | null;
  image_url: string | null;
  image_alt: string | null;
  results: string;
  position: number;
  published: number;
  created_at: string;
  updated_at: string;
}
function mapPortfolio(r: PortfolioRow): PortfolioItem {
  let results: string[] = [];
  try {
    const p = JSON.parse(r.results || '[]');
    if (Array.isArray(p)) results = p.map(String);
  } catch {
    /* */
  }
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    brand: s(r.brand),
    category: s(r.category),
    summary: s(r.summary),
    body: s(r.body),
    imageUrl: s(r.image_url),
    imageAlt: s(r.image_alt),
    results,
    position: num(r.position),
    published: bool(r.published),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class PortfolioRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  list(includeUnpublished = false): Promise<PortfolioItem[]> {
    const where = includeUnpublished ? '' : 'WHERE published = 1';
    return this.db
      .query<PortfolioRow>(`SELECT * FROM portfolio_items ${where} ORDER BY position ASC, created_at ASC`)
      .then((rs) => rs.map(mapPortfolio));
  }
  async findById(id: string): Promise<PortfolioItem | undefined> {
    const r = await this.db.get<PortfolioRow>('SELECT * FROM portfolio_items WHERE id = ?', [id]);
    return r ? mapPortfolio(r) : undefined;
  }
  async findBySlug(slug: string): Promise<PortfolioItem | undefined> {
    const r = await this.db.get<PortfolioRow>('SELECT * FROM portfolio_items WHERE slug = ?', [slug]);
    return r ? mapPortfolio(r) : undefined;
  }
  async create(input: Partial<PortfolioItem> & { slug: string; title: string }): Promise<PortfolioItem> {
    const id = uuid();
    const ts = nowIso();
    await this.db.run(
      `INSERT INTO portfolio_items (id, slug, title, brand, category, summary, body, image_url, image_alt, results, position, published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.slug,
        input.title,
        input.brand ?? null,
        input.category ?? null,
        input.summary ?? null,
        input.body ?? null,
        input.imageUrl ?? null,
        input.imageAlt ?? null,
        JSON.stringify(input.results ?? []),
        input.position ?? 0,
        input.published === false ? 0 : 1,
        ts,
        ts,
      ],
    );
    return (await this.findById(id))!;
  }
  async update(id: string, patch: Partial<PortfolioItem>): Promise<PortfolioItem | undefined> {
    const cols: Record<string, string> = {
      slug: 'slug',
      title: 'title',
      brand: 'brand',
      category: 'category',
      summary: 'summary',
      body: 'body',
      imageUrl: 'image_url',
      imageAlt: 'image_alt',
      position: 'position',
      published: 'published',
    };
    const { sets, params } = buildUpdate(patch, cols);
    if (patch.results !== undefined) {
      sets.push('results = ?');
      params.push(JSON.stringify(patch.results));
    }
    if (!sets.length) return this.findById(id);
    sets.push('updated_at = ?');
    params.push(nowIso(), id);
    await this.db.run(`UPDATE portfolio_items SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }
  async delete(id: string): Promise<boolean> {
    return (await this.db.run('DELETE FROM portfolio_items WHERE id = ?', [id])).changes > 0;
  }
}

/* ----------------------------- testimonials ----------------------------- */

interface TestimonialRow extends Row {
  id: string;
  author_name: string;
  author_role: string | null;
  author_company: string | null;
  quote: string;
  avatar_url: string | null;
  rating: number | null;
  position: number;
  published: number;
  created_at: string;
  updated_at: string;
}
function mapTestimonial(r: TestimonialRow): Testimonial {
  return {
    id: r.id,
    authorName: r.author_name,
    authorRole: s(r.author_role),
    authorCompany: s(r.author_company),
    quote: r.quote,
    avatarUrl: s(r.avatar_url),
    rating: r.rating === null ? null : num(r.rating),
    position: num(r.position),
    published: bool(r.published),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class TestimonialsRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  list(includeUnpublished = false): Promise<Testimonial[]> {
    const where = includeUnpublished ? '' : 'WHERE published = 1';
    return this.db
      .query<TestimonialRow>(`SELECT * FROM testimonials ${where} ORDER BY position ASC, created_at ASC`)
      .then((rs) => rs.map(mapTestimonial));
  }
  async findById(id: string): Promise<Testimonial | undefined> {
    const r = await this.db.get<TestimonialRow>('SELECT * FROM testimonials WHERE id = ?', [id]);
    return r ? mapTestimonial(r) : undefined;
  }
  async create(input: Partial<Testimonial> & { authorName: string; quote: string }): Promise<Testimonial> {
    const id = uuid();
    const ts = nowIso();
    await this.db.run(
      `INSERT INTO testimonials (id, author_name, author_role, author_company, quote, avatar_url, rating, position, published, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.authorName,
        input.authorRole ?? null,
        input.authorCompany ?? null,
        input.quote,
        input.avatarUrl ?? null,
        input.rating ?? null,
        input.position ?? 0,
        input.published === false ? 0 : 1,
        ts,
        ts,
      ],
    );
    return (await this.findById(id))!;
  }
  async update(id: string, patch: Partial<Testimonial>): Promise<Testimonial | undefined> {
    const cols: Record<string, string> = {
      authorName: 'author_name',
      authorRole: 'author_role',
      authorCompany: 'author_company',
      quote: 'quote',
      avatarUrl: 'avatar_url',
      rating: 'rating',
      position: 'position',
      published: 'published',
    };
    const { sets, params } = buildUpdate(patch, cols);
    if (!sets.length) return this.findById(id);
    sets.push('updated_at = ?');
    params.push(nowIso(), id);
    await this.db.run(`UPDATE testimonials SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }
  async delete(id: string): Promise<boolean> {
    return (await this.db.run('DELETE FROM testimonials WHERE id = ?', [id])).changes > 0;
  }
}

/* ------------------------------ team ------------------------------------ */

interface TeamRow extends Row {
  id: string;
  name: string;
  role: string | null;
  bio: string | null;
  photo_url: string | null;
  email: string | null;
  position: number;
  published: number;
  created_at: string;
  updated_at: string;
}
function mapTeam(r: TeamRow): TeamMember {
  return {
    id: r.id,
    name: r.name,
    role: s(r.role),
    bio: s(r.bio),
    photoUrl: s(r.photo_url),
    email: s(r.email),
    position: num(r.position),
    published: bool(r.published),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class TeamRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  list(includeUnpublished = false): Promise<TeamMember[]> {
    const where = includeUnpublished ? '' : 'WHERE published = 1';
    return this.db
      .query<TeamRow>(`SELECT * FROM team_members ${where} ORDER BY position ASC, created_at ASC`)
      .then((rs) => rs.map(mapTeam));
  }
  async findById(id: string): Promise<TeamMember | undefined> {
    const r = await this.db.get<TeamRow>('SELECT * FROM team_members WHERE id = ?', [id]);
    return r ? mapTeam(r) : undefined;
  }
  async create(input: Partial<TeamMember> & { name: string }): Promise<TeamMember> {
    const id = uuid();
    const ts = nowIso();
    await this.db.run(
      `INSERT INTO team_members (id, name, role, bio, photo_url, email, position, published, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.name,
        input.role ?? null,
        input.bio ?? null,
        input.photoUrl ?? null,
        input.email ?? null,
        input.position ?? 0,
        input.published === false ? 0 : 1,
        ts,
        ts,
      ],
    );
    return (await this.findById(id))!;
  }
  async update(id: string, patch: Partial<TeamMember>): Promise<TeamMember | undefined> {
    const cols: Record<string, string> = {
      name: 'name',
      role: 'role',
      bio: 'bio',
      photoUrl: 'photo_url',
      email: 'email',
      position: 'position',
      published: 'published',
    };
    const { sets, params } = buildUpdate(patch, cols);
    if (!sets.length) return this.findById(id);
    sets.push('updated_at = ?');
    params.push(nowIso(), id);
    await this.db.run(`UPDATE team_members SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }
  async delete(id: string): Promise<boolean> {
    return (await this.db.run('DELETE FROM team_members WHERE id = ?', [id])).changes > 0;
  }
}

/* ------------------------------- posts ---------------------------------- */

interface PostRow extends Row {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  cover_image_url: string | null;
  author_name: string | null;
  status: PostStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}
function mapPost(r: PostRow): Post {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: s(r.excerpt),
    body: s(r.body),
    coverImageUrl: s(r.cover_image_url),
    authorName: s(r.author_name),
    status: r.status,
    publishedAt: s(r.published_at),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export class PostsRepo {
  private readonly db: Database;
  constructor(db: Database) {
    this.db = db;
  }

  list(includeDrafts = false): Promise<Post[]> {
    const where = includeDrafts ? '' : "WHERE status = 'published'";
    return this.db
      .query<PostRow>(`SELECT * FROM posts ${where} ORDER BY COALESCE(published_at, created_at) DESC`)
      .then((rs) => rs.map(mapPost));
  }
  async findById(id: string): Promise<Post | undefined> {
    const r = await this.db.get<PostRow>('SELECT * FROM posts WHERE id = ?', [id]);
    return r ? mapPost(r) : undefined;
  }
  async findBySlug(slug: string, includeDrafts = false): Promise<Post | undefined> {
    const r = await this.db.get<PostRow>(
      `SELECT * FROM posts WHERE slug = ? ${includeDrafts ? '' : "AND status = 'published'"}`,
      [slug],
    );
    return r ? mapPost(r) : undefined;
  }
  async create(input: Partial<Post> & { slug: string; title: string }): Promise<Post> {
    const id = uuid();
    const ts = nowIso();
    const status: PostStatus = input.status === 'published' ? 'published' : 'draft';
    const publishedAt = status === 'published' ? (input.publishedAt ?? ts) : null;
    await this.db.run(
      `INSERT INTO posts (id, slug, title, excerpt, body, cover_image_url, author_name, status, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.slug,
        input.title,
        input.excerpt ?? null,
        input.body ?? null,
        input.coverImageUrl ?? null,
        input.authorName ?? null,
        status,
        publishedAt,
        ts,
        ts,
      ],
    );
    return (await this.findById(id))!;
  }
  async update(id: string, patch: Partial<Post>): Promise<Post | undefined> {
    const existing = await this.findById(id);
    if (!existing) return undefined;
    const cols: Record<string, string> = {
      slug: 'slug',
      title: 'title',
      excerpt: 'excerpt',
      body: 'body',
      coverImageUrl: 'cover_image_url',
      authorName: 'author_name',
      status: 'status',
      publishedAt: 'published_at',
    };
    const { sets, params } = buildUpdate(patch, cols);
    // manage published_at transitions
    if (patch.status === 'published' && existing.status !== 'published' && patch.publishedAt === undefined) {
      sets.push('published_at = ?');
      params.push(nowIso());
    } else if (patch.status === 'draft') {
      // clear scheduled publish time when reverting to draft unless explicitly set
      if (patch.publishedAt === undefined) {
        sets.push('published_at = ?');
        params.push(null);
      }
    }
    if (!sets.length) return existing;
    sets.push('updated_at = ?');
    params.push(nowIso(), id);
    await this.db.run(`UPDATE posts SET ${sets.join(', ')} WHERE id = ?`, params);
    return this.findById(id);
  }
  async delete(id: string): Promise<boolean> {
    return (await this.db.run('DELETE FROM posts WHERE id = ?', [id])).changes > 0;
  }
}

/* ------------------------------ helpers --------------------------------- */

function buildUpdate(
  patch: Record<string, unknown>,
  cols: Record<string, string>,
): { sets: string[]; params: SqlParam[] } {
  const sets: string[] = [];
  const params: SqlParam[] = [];
  for (const [key, col] of Object.entries(cols)) {
    if (patch[key] === undefined) continue;
    let val = patch[key];
    if (typeof val === 'boolean') val = val ? 1 : 0;
    if (val === undefined) continue;
    sets.push(`${col} = ?`);
    params.push(val === null ? null : (val as SqlParam));
  }
  return { sets, params };
}
