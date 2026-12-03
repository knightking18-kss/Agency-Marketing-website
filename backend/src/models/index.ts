// ---- shared ----
export type Role = 'admin' | 'editor';

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface Session {
  id: string;
  userId: string;
  csrfToken: string;
  createdAt: string;
  expiresAt: string;
  lastSeenAt: string | null;
}

// ---- leads ----
export type LeadSource = 'brand_enquiry' | 'creator_application' | 'contact';
export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'won' | 'lost' | 'spam';
export const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'won', 'lost', 'spam'];
export const LEAD_SOURCES: LeadSource[] = ['brand_enquiry', 'creator_application', 'contact'];

export interface Lead {
  id: string;
  source: LeadSource;
  name: string | null;
  company: string | null;
  email: string;
  phone: string | null;
  message: string | null;
  status: LeadStatus;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// ---- content ----
export interface Service {
  id: string;
  slug: string;
  title: string;
  description: string;
  icon: string | null;
  position: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PortfolioItem {
  id: string;
  slug: string;
  title: string;
  brand: string | null;
  category: string | null;
  summary: string | null;
  body: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  results: string[];
  position: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Testimonial {
  id: string;
  authorName: string;
  authorRole: string | null;
  authorCompany: string | null;
  quote: string;
  avatarUrl: string | null;
  rating: number | null;
  position: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string | null;
  bio: string | null;
  photoUrl: string | null;
  email: string | null;
  position: number;
  published: boolean;
  createdAt: string;
  updatedAt: string;
}

export type PostStatus = 'draft' | 'published';

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string | null;
  coverImageUrl: string | null;
  authorName: string | null;
  status: PostStatus;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  filename: string;
  originalName: string | null;
  mime: string;
  size: number;
  url: string;
  storageKey: string;
  uploadedBy: string | null;
  createdAt: string;
}

// ---- newsletter ----
export type NewsletterStatus = 'pending' | 'confirmed' | 'unsubscribed';

export interface NewsletterSubscriber {
  id: string;
  email: string;
  status: NewsletterStatus;
  source: string | null;
  createdAt: string;
  confirmedAt: string | null;
  unsubscribedAt: string | null;
}

// ---- analytics ----
export interface AnalyticsEvent {
  id: string;
  name: string;
  path: string | null;
  props: Record<string, unknown>;
  createdAt: string;
}
