import type { Database } from '../db/types.ts';
import {
  ServicesRepo, PortfolioRepo, TestimonialsRepo, TeamRepo, PostsRepo,
} from '../repositories/contentRepo.ts';
import { slugify } from '../lib/slug.ts';
import { AppError } from '../lib/httpError.ts';

/** Thin orchestration over content repositories (slug handling, validation hooks). */
export class ContentService {
  readonly services: ServicesRepo;
  readonly portfolio: PortfolioRepo;
  readonly testimonials: TestimonialsRepo;
  readonly team: TeamRepo;
  readonly posts: PostsRepo;

  constructor(db: Database) {
    this.services = new ServicesRepo(db);
    this.portfolio = new PortfolioRepo(db);
    this.testimonials = new TestimonialsRepo(db);
    this.team = new TeamRepo(db);
    this.posts = new PostsRepo(db);
  }

  async uniqueServiceSlug(base: string, excludeId?: string): Promise<string> {
    return this.uniqueSlug(base, async (slug) => {
      const found = await this.services.findBySlug(slug);
      return !!found && found.id !== excludeId;
    });
  }

  async uniquePortfolioSlug(base: string, excludeId?: string): Promise<string> {
    return this.uniqueSlug(base, async (slug) => {
      const found = await this.portfolio.findBySlug(slug);
      return !!found && found.id !== excludeId;
    });
  }

  async uniquePostSlug(base: string, excludeId?: string): Promise<string> {
    return this.uniqueSlug(base, async (slug) => {
      const found = await this.posts.findBySlug(slug, true);
      return !!found && found.id !== excludeId;
    });
  }

  private async uniqueSlug(base: string, taken: (slug: string) => Promise<boolean>): Promise<string> {
    const root = slugify(base);
    let slug = root;
    let i = 2;
    while (await taken(slug)) {
      slug = `${root}-${i++}`;
      if (i > 1000) throw AppError.conflict('Could not generate a unique slug');
    }
    return slug;
  }
}
