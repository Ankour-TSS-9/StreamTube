import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { VideoCard } from '../components/video/VideoCard';
import Home from '../pages/Home';
import Trending from '../pages/Trending';
import { SAMPLE_VIDEOS } from '../lib/sampleData';
import { computeTrendingVideos, filterVideos, normalizeCategory } from '../lib/videos';
import type { VideoWithChannel } from '../types/database';

const mockUseAuth = vi.fn();
const mockUseLatestVideos = vi.fn();
const mockUseTrendingVideos = vi.fn();
const mockUseContinueWatching = vi.fn();

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../hooks/useVideos', () => ({
  useLatestVideos: () => mockUseLatestVideos(),
  useTrendingVideos: () => mockUseTrendingVideos(),
  useContinueWatching: () => mockUseContinueWatching(),
}));

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="loc">{`${location.pathname}${location.search}`}</span>;
}

describe('video filtering and trending helpers', () => {
  it('filters case-insensitively by title, channel name, and category', () => {
    expect(filterVideos(SAMPLE_VIDEOS, { query: 'rust', category: 'All' }).length).toBe(1);
    expect(filterVideos(SAMPLE_VIDEOS, { query: 'soundcraft', category: 'All' }).length).toBe(2);
    expect(filterVideos(SAMPLE_VIDEOS, { query: '', category: 'Coding' }).length).toBe(2);
    expect(filterVideos(SAMPLE_VIDEOS, { query: 'soundcraft', category: 'Coding' }).length).toBe(0);
    expect(normalizeCategory('coding')).toBe('Coding');
    expect(normalizeCategory('unknown')).toBe('All');
  });

  it('orders last 30 days by views then likes and backfills to 8 with all-time views', () => {
    const now = new Date('2026-12-10T00:00:00Z');
    const makeVideo = (id: string, daysOld: number, views: number, likes: number): VideoWithChannel => ({
      id,
      owner_id: 'u1',
      title: `Video ${id}`,
      description: '',
      thumbnail_url: null,
      video_url: '',
      category: 'Coding',
      view_count: views,
      like_count: likes,
      duration_seconds: 120,
      created_at: new Date(now.getTime() - daysOld * 86_400_000).toISOString(),
      profiles: { id: 'u1', display_name: 'Channel', avatar_url: null },
    });

    const list = [
      makeVideo('old-giant', 60, 999_999, 100),
      makeVideo('old-small', 90, 50, 10),
      makeVideo('recent-tie-low-like', 5, 1000, 10),
      makeVideo('recent-tie-high-like', 5, 1000, 50),
      makeVideo('recent-top', 2, 5000, 5),
    ];

    const ranked = computeTrendingVideos(list, now, 4);
    expect(ranked.map((v) => v.id)).toEqual([
      'recent-top',
      'recent-tie-high-like',
      'recent-tie-low-like',
      'old-giant',
    ]);
  });
});

describe('VideoCard component', () => {
  it('renders title, channel, formatted views, duration, and sample badge', () => {
    const video = SAMPLE_VIDEOS[0]!;
    render(
      <MemoryRouter>
        <VideoCard video={video} />
      </MemoryRouter>,
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', `/watch/${video.id}`);
    expect(screen.getByText(video.title)).toBeInTheDocument();
    expect(screen.getByText('Systems Lab')).toBeInTheDocument();
    expect(screen.getByText(/142K views/)).toBeInTheDocument();
    expect(screen.getByText('18:44')).toBeInTheDocument();
    expect(screen.getByText('Sample')).toBeInTheDocument();
    expect(screen.getByAltText(video.title)).toHaveAttribute('loading', 'lazy');
  });
});

describe('Home & Trending pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({ user: null });
    mockUseLatestVideos.mockReturnValue({
      isLoading: false,
      isError: false,
      data: { videos: SAMPLE_VIDEOS, isSampleFallback: true },
      refetch: vi.fn(),
    });
    mockUseTrendingVideos.mockReturnValue({
      isLoading: false,
      isError: false,
      data: { videos: SAMPLE_VIDEOS.slice(0, 4), isSampleFallback: true },
      refetch: vi.fn(),
    });
    mockUseContinueWatching.mockReturnValue({
      isLoading: false,
      data: [],
    });
  });

  it('renders hero, hides continue watching when signed out, and updates URL on category click', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Home />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('FEATURED')).toBeInTheDocument();
    expect(screen.queryByText('Continue watching')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Coding' }));
    expect(screen.getByTestId('loc')).toHaveTextContent('/?cat=Coding');
    expect(screen.getByText('Coding videos')).toBeInTheDocument();
  });

  it('shows Continue watching when signed in with history', () => {
    mockUseAuth.mockReturnValue({ user: { id: 'user-1' } });
    mockUseContinueWatching.mockReturnValue({
      isLoading: false,
      data: [SAMPLE_VIDEOS[1]!],
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Home />
      </MemoryRouter>,
    );

    expect(screen.getByText('Continue watching')).toBeInTheDocument();
  });

  it('shows empty state when search has no matches and lets user clear filters', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/?q=nonexistentterm']}>
        <Routes>
          <Route
            path="/"
            element={
              <>
                <Home />
                <LocationProbe />
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText('No matching videos')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show all videos' }));
    expect(screen.getByTestId('loc')).toHaveTextContent('/');
  });

  it('renders Trending page and handles error retry state', async () => {
    const user = userEvent.setup();
    const refetch = vi.fn();
    mockUseTrendingVideos.mockReturnValue({
      isLoading: false,
      isError: true,
      error: new Error('Network timeout'),
      refetch,
    });

    render(
      <MemoryRouter initialEntries={['/trending']}>
        <Trending />
      </MemoryRouter>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Network timeout');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
