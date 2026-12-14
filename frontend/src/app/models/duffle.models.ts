export type PlatformType =
  | 'YOUTUBE'
  | 'REDDIT'
  | 'TWITTER'
  | 'FACEBOOK'
  | 'INSTAGRAM'
  | 'FLIPKART'
  | 'AMAZON'
  | 'OTHER';

export type FilterValue = 'ALL' | PlatformType;

export interface PlatformFilterOption {
  value: FilterValue;
  label: string;
  dotClass?: string;
}

export const PLATFORM_FILTERS: readonly PlatformFilterOption[] = [
  { value: 'ALL', label: 'All Posts' },
  { value: 'YOUTUBE', label: 'YouTube', dotClass: 'youtube' },
  { value: 'REDDIT', label: 'Reddit', dotClass: 'reddit' },
  { value: 'TWITTER', label: 'Twitter / X', dotClass: 'twitter' },
  { value: 'FACEBOOK', label: 'Facebook', dotClass: 'facebook' },
  { value: 'INSTAGRAM', label: 'Instagram', dotClass: 'instagram' },
  { value: 'FLIPKART', label: 'Flipkart', dotClass: 'flipkart' },
  { value: 'AMAZON', label: 'Amazon', dotClass: 'amazon' },
  { value: 'OTHER', label: 'Others', dotClass: 'other' }
];

export const DEFAULT_TAG_NAME = 'general';
export const PRIVATE_TAG_NAME = 'private';

export type TagFilterValue = 'ALL' | string;

export interface TagItem {
  id: number;
  name: string;
  isDefault: boolean;
  isSystem?: boolean;
  postCount: number;
  createdAt?: string;
}

export interface PostItem {
  id: number;
  userId: number;
  url: string;
  platform: PlatformType;
  title: string;
  author?: string | null;
  description?: string | null;
  thumbnailUrl?: string | null;
  contentHtml?: string | null;
  createdAt: string;
  savedByUsername?: string | null;
  savedByUsers?: string[];
  savedCount?: number;
  savedByCurrentUser?: boolean;
  trending?: boolean;
  tags?: string[];
}

export interface ParsePreview {
  url: string;
  platform: PlatformType;
  title: string;
  author?: string | null;
  description?: string | null;
  thumbnailUrl?: string | null;
  contentHtml?: string | null;
  savedByUsers?: string[];
  savedCount?: number;
  alreadySavedByYou?: boolean;
}

export interface UserProfile {
  username: string;
  totalSaved: number;
  memberSince: string;
  posts: PostItem[];
}

export interface PostSaver {
  userId: number;
  username: string;
  savedAt?: string;
  isCurrentUser?: boolean;
  memberSince?: string;
  totalSaved?: number;
}

export interface AuthResponse {
  token: string;
  email: string;
  userId: number;
  username: string;
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'info' | 'success' | 'error';
}

export interface SavedUsersModalContext {
  url: string;
  title?: string | null;
  platform?: string | null;
  savedByUsers?: string[];
  savedCount?: number;
}

export interface PagedPostsResponse {
  items: PostItem[];
  page: number;
  size: number;
  totalElements: number;
  totalUserPosts: number;
  hasMore: boolean;
  domainCounts: Record<string, number>;
}

export function computeDomainCounts(posts: readonly Pick<PostItem, 'platform'>[]): Record<string, number> {
  const counts: Record<string, number> = { ALL: posts.length };
  for (const post of posts) {
    counts[post.platform] = (counts[post.platform] ?? 0) + 1;
  }
  return counts;
}

