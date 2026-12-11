import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from '../App';
import { queryClient } from '../lib/queryClient';
import { SAMPLE_VIDEOS } from '../lib/sampleData';
import { isSupabaseConfigured, supabase, supabaseConfigError } from '../lib/supabase';

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    session: null,
    user: null,
    profile: null,
    loading: false,
    isConfigured: true,
    isPasswordRecovery: false,
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    requestPasswordReset: vi.fn(),
    updatePassword: vi.fn(),
    refreshProfile: vi.fn(),
  }),
}));

vi.mock('../hooks/useVideos', () => ({
  useLatestVideos: () => ({
    isLoading: false,
    isError: false,
    data: { videos: SAMPLE_VIDEOS, isSampleFallback: true },
    refetch: vi.fn(),
  }),
  useTrendingVideos: () => ({
    isLoading: false,
    isError: false,
    data: { videos: SAMPLE_VIDEOS.slice(0, 4), isSampleFallback: true },
    refetch: vi.fn(),
  }),
  useContinueWatching: () => ({
    isLoading: false,
    data: [],
  }),
}));

describe('supabase client missing-env fallback', () => {
  it('does not crash and exports null when env vars are absent', () => {
    if (!isSupabaseConfigured) {
      expect(supabase).toBeNull();
      expect(supabaseConfigError).toContain('VITE_SUPABASE_URL');
    } else {
      expect(supabase).not.toBeNull();
    }
  });
});

describe('AppRoutes foundation shell', () => {
  it('renders navigation, featured hero, and video sections on /', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getByText('STREAMTUBE')).toBeInTheDocument();
    expect(screen.getAllByPlaceholderText('Search videos and channels').length).toBeGreaterThan(0);
    expect(await screen.findByText('FEATURED')).toBeInTheDocument();
    expect(screen.getByText('Trending now')).toBeInTheDocument();
    expect(screen.getByText('Latest')).toBeInTheDocument();
  });

  it('renders friendly 404 for unknown routes', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={['/does-not-exist']}>
          <Routes>
            <Route path="*" element={<AppRoutes />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Page not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
  });
});
