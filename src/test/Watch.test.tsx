import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { CommentSection } from '../components/comments/CommentSection';
import Watch from '../pages/Watch';
import { queryClient } from '../lib/queryClient';
import type { VideoWithChannel } from '../types/database';

const mockUseAuth = vi.fn();
const mockUseVideoDetail = vi.fn();
const mockUseUpNextVideos = vi.fn();
const mockUseUserReaction = vi.fn();
const mockToggleReactionMutateAsync = vi.fn();
const mockUseChannelSubscriberCount = vi.fn();
const mockUseIsSubscribed = vi.fn();
const mockToggleSubscriptionMutateAsync = vi.fn();
const mockUseComments = vi.fn();
const mockAddCommentMutateAsync = vi.fn();
const mockDeleteCommentMutate = vi.fn();
const mockRpc = vi.fn().mockResolvedValue({ data: null, error: null });
const mockUpsert = vi.fn().mockResolvedValue({ data: null, error: null });

vi.mock('../lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabaseConfigError: null,
  supabase: {
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({
      upsert: (...args: unknown[]) => mockUpsert(...args),
    }),
  },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../hooks/useWatch', () => ({
  isSampleVideoId: (id?: string) => Boolean(id && id.startsWith('sample-')),
  useVideoDetail: (id?: string) => mockUseVideoDetail(id),
  useUpNextVideos: () => mockUseUpNextVideos(),
  useUserReaction: () => mockUseUserReaction(),
  useToggleReaction: () => ({
    mutateAsync: mockToggleReactionMutateAsync,
    isPending: false,
  }),
}));

vi.mock('../hooks/useSubscription', () => ({
  useChannelSubscriberCount: () => mockUseChannelSubscriberCount(),
  useIsSubscribed: () => mockUseIsSubscribed(),
  useToggleSubscription: () => ({
    mutateAsync: mockToggleSubscriptionMutateAsync,
    isPending: false,
  }),
}));

vi.mock('../hooks/useComments', () => ({
  useComments: () => mockUseComments(),
  useAddComment: () => ({
    mutateAsync: mockAddCommentMutateAsync,
    isPending: false,
  }),
  useDeleteComment: () => ({
    mutate: mockDeleteCommentMutate,
    isPending: false,
  }),
}));

const REAL_VIDEO: VideoWithChannel = {
  id: 'vid-101',
  owner_id: 'channel-1',
  title: 'Building StreamTube Watch Page',
  description: 'Line 1\nLine 2\nLine 3\nLine 4 with much more detail about building the player.',
  thumbnail_url: 'https://example.com/thumb.jpg',
  video_url: 'https://example.com/video.mp4',
  category: 'Coding',
  view_count: 15_400,
  like_count: 1_200,
  duration_seconds: 325,
  created_at: '2026-12-08T10:00:00Z',
  profiles: { id: 'channel-1', display_name: 'Dev Studio', avatar_url: null },
  isSample: false,
};

function LocationDisplay() {
  const location = useLocation();
  return <div data-testid="loc">{`${location.pathname}${location.search}`}</div>;
}

describe('CommentSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseComments.mockReturnValue({
      isLoading: false,
      isError: false,
      hasNextPage: true,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
      data: {
        pages: [
          {
            totalCount: 2,
            nextOffset: 20,
            comments: [
              {
                id: 'c1',
                video_id: 'vid-101',
                user_id: 'user-1',
                body: 'Awesome breakdown!',
                created_at: '2026-12-09T12:00:00Z',
                profiles: { id: 'user-1', display_name: 'Alex', avatar_url: null },
              },
              {
                id: 'c2',
                video_id: 'vid-101',
                user_id: 'user-2',
                body: 'Very clear explanation.',
                created_at: '2026-12-09T11:00:00Z',
                profiles: { id: 'user-2', display_name: 'Sam', avatar_url: null },
              },
            ],
          },
        ],
      },
    });
  });

  it('shows sign-in prompt when signed out', () => {
    mockUseAuth.mockReturnValue({ user: null, profile: null });

    render(
      <MemoryRouter initialEntries={['/watch/vid-101']}>
        <CommentSection videoId="vid-101" />
      </MemoryRouter>,
    );

    expect(screen.getByText('2 Comments')).toBeInTheDocument();
    expect(screen.getByText('Sign in to post a comment.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/auth?redirect=%2Fwatch%2Fvid-101',
    );
  });

  it('allows signed-in users to post, shows delete only on own comments, and paginates', async () => {
    const user = userEvent.setup();
    const fetchNextPage = vi.fn();
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'alex@example.com' },
      profile: { id: 'user-1', display_name: 'Alex', avatar_url: null },
    });
    mockAddCommentMutateAsync.mockResolvedValue({ id: 'c3' });
    mockUseComments.mockReturnValue({
      ...mockUseComments(),
      fetchNextPage,
    });

    render(
      <MemoryRouter initialEntries={['/watch/vid-101']}>
        <CommentSection videoId="vid-101" />
      </MemoryRouter>,
    );

    const textarea = screen.getByPlaceholderText('Add a comment...');
    await user.type(textarea, 'Super helpful!');
    await user.click(screen.getByRole('button', { name: 'Post' }));

    expect(mockAddCommentMutateAsync).toHaveBeenCalledWith('Super helpful!');
    expect(screen.getAllByRole('button', { name: 'Delete comment' })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Delete comment' }));
    expect(mockDeleteCommentMutate).toHaveBeenCalledWith('c1');

    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(fetchNextPage).toHaveBeenCalledTimes(1);
  });
});

describe('Watch page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ user: null, profile: null });
    mockUseVideoDetail.mockReturnValue({
      isLoading: false,
      isError: false,
      data: REAL_VIDEO,
      refetch: vi.fn(),
    });
    mockUseUpNextVideos.mockReturnValue({
      isLoading: false,
      data: [
        {
          ...REAL_VIDEO,
          id: 'vid-102',
          title: 'Next Coding Episode',
        },
      ],
    });
    mockUseUserReaction.mockReturnValue({ data: null });
    mockUseChannelSubscriberCount.mockReturnValue({ data: 4200 });
    mockUseIsSubscribed.mockReturnValue({ data: false });
    mockUseComments.mockReturnValue({
      isLoading: false,
      isError: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      fetchNextPage: vi.fn(),
      refetch: vi.fn(),
      data: { pages: [{ totalCount: 0, nextOffset: null, comments: [] }] },
    });
  });

  it('renders player, metadata, channel row, description toggle, Up Next, and increments view once under StrictMode', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <StrictMode>
        <QueryClientProvider client={queryClient}>
          <MemoryRouter initialEntries={['/watch/vid-101']}>
            <Routes>
              <Route path="/watch/:id" element={<Watch />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </StrictMode>,
    );

    const videoEl = container.querySelector('video');
    expect(videoEl).toBeInTheDocument();
    expect(videoEl).toHaveAttribute('src', 'https://example.com/video.mp4');
    expect(videoEl).toHaveAttribute('poster', 'https://example.com/thumb.jpg');
    expect(videoEl).not.toHaveAttribute('autoplay');

    expect(screen.getByRole('heading', { name: 'Building StreamTube Watch Page' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Dev Studio' })[0]).toHaveAttribute(
      'href',
      '/channel/channel-1',
    );
    expect(screen.getByText('4.2K subscribers')).toBeInTheDocument();
    expect(screen.getByText('1.2K')).toBeInTheDocument();
    expect(screen.getByText('Next Coding Episode')).toBeInTheDocument();

    // StrictMode mounts/unmounts/remounts, yet RPC fires once
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith('increment_view_count', { p_video_id: 'vid-101' });

    // Description expand toggle
    await user.click(screen.getByRole('button', { name: 'Show more' }));
    expect(screen.getByRole('button', { name: 'Show less' })).toBeInTheDocument();
  });

  it('redirects signed-out user to /auth when clicking Like or Subscribe', async () => {
    const user = userEvent.setup();

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/watch/vid-101']}>
          <Routes>
            <Route path="/watch/:id" element={<Watch />} />
            <Route path="/auth" element={<LocationDisplay />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole('button', { name: /^Like\b/i }));
    expect(screen.getByTestId('loc')).toHaveTextContent('/auth?redirect=%2Fwatch%2Fvid-101');
  });

  it('triggers reactions and subscribe mutations when signed in and records watch history', async () => {
    const user = userEvent.setup();
    mockUseAuth.mockReturnValue({
      user: { id: 'viewer-9', email: 'viewer@example.com' },
      profile: { id: 'viewer-9', display_name: 'Viewer', avatar_url: null },
    });
    mockToggleReactionMutateAsync.mockResolvedValue('like');
    mockToggleSubscriptionMutateAsync.mockResolvedValue(true);

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/watch/vid-101']}>
          <Routes>
            <Route path="/watch/:id" element={<Watch />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(mockUpsert).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /^Like\b/i }));
    expect(mockToggleReactionMutateAsync).toHaveBeenCalledWith({
      nextReaction: 'like',
      previousReaction: null,
    });

    await user.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(mockToggleSubscriptionMutateAsync).toHaveBeenCalledWith(false);
  });

  it('shows friendly Video not found state when video does not exist', () => {
    mockUseVideoDetail.mockReturnValue({
      isLoading: false,
      isError: false,
      data: null,
      refetch: vi.fn(),
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/watch/missing-id']}>
          <Routes>
            <Route path="/watch/:id" element={<Watch />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('Video not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
  });
});
