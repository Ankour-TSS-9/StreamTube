export const VIDEO_CATEGORIES = ['Music', 'Gaming', 'Coding', 'News', 'Sports'] as const;
export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

export type ReactionType = 'like' | 'dislike';

export interface Profile {
  id: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
}

export interface VideoRow {
  id: string;
  owner_id: string;
  title: string;
  description: string;
  thumbnail_url: string | null;
  video_url: string;
  category: VideoCategory;
  view_count: number;
  like_count: number;
  duration_seconds: number | null;
  created_at: string;
}

export interface VideoWithChannel extends VideoRow {
  profiles?: Pick<Profile, 'id' | 'display_name' | 'avatar_url'> | null;
  isSample?: boolean;
}

export interface VideoReaction {
  user_id: string;
  video_id: string;
  reaction: ReactionType;
  created_at: string;
}

export interface CommentRow {
  id: string;
  video_id: string;
  user_id: string;
  body: string;
  created_at: string;
  profiles?: Pick<Profile, 'id' | 'display_name' | 'avatar_url'> | null;
}

export interface SubscriptionRow {
  subscriber_id: string;
  channel_id: string;
  created_at: string;
}

export interface WatchHistoryRow {
  user_id: string;
  video_id: string;
  watched_at: string;
}

export interface ActivityEventInsert {
  user_id: string;
  event_type: string;
  detail?: Record<string, unknown>;
}
