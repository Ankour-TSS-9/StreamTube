import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import {
  buildStorageObjectPath,
  extractStoragePathFromPublicUrl,
  formatFileSize,
} from '../lib/media';
import { SAMPLE_VIDEOS } from '../lib/sampleData';
import Channel from '../pages/Channel';
import Library from '../pages/Library';
import Settings from '../pages/Settings';
import Subscriptions from '../pages/Subscriptions';
import Upload from '../pages/Upload';

const mockUseAuth = vi.fn();
const mockUploadState = {
  isUploading: false,
  progress: 0,
  statusText: '',
  error: null as string | null,
};
const mockUploadFn = vi.fn();
const mockCancelUploadFn = vi.fn();
const mockResetErrorFn = vi.fn();

const mockUseMyWatchHistory = vi.fn();
const mockClearHistoryMutate = vi.fn();
const mockUseMyUploads = vi.fn();
const mockUpdateVideoMutateAsync = vi.fn();
const mockDeleteVideoMutate = vi.fn();
const mockUseSubscriptionsFeed = vi.fn();
const mockUseChannelData = vi.fn();
const mockUpdateProfileMutateAsync = vi.fn();
const mockUseChannelSubscriberCount = vi.fn();
const mockUseIsSubscribed = vi.fn();
const mockToggleSubscriptionMutateAsync = vi.fn();

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('../hooks/useUpload', () => ({
  useUploadVideo: () => ({
    ...mockUploadState,
    upload: mockUploadFn,
    cancelUpload: mockCancelUploadFn,
    resetError: mockResetErrorFn,
  }),
}));

vi.mock('../hooks/useAccount', () => ({
  useMyWatchHistory: () => mockUseMyWatchHistory(),
  useClearWatchHistory: () => ({ mutate: mockClearHistoryMutate, isPending: false }),
  useMyUploads: () => mockUseMyUploads(),
  useUpdateVideo: () => ({ mutateAsync: mockUpdateVideoMutateAsync, isPending: false }),
  useDeleteVideo: () => ({ mutate: mockDeleteVideoMutate, isPending: false }),
  useSubscriptionsFeed: () => mockUseSubscriptionsFeed(),
  useChannelData: () => mockUseChannelData(),
  useUpdateProfile: () => ({ mutateAsync: mockUpdateProfileMutateAsync, isPending: false }),
}));

vi.mock('../hooks/useSubscription', () => ({
  useChannelSubscriberCount: () => mockUseChannelSubscriberCount(),
  useIsSubscribed: () => mockUseIsSubscribed(),
  useToggleSubscription: () => ({
    mutateAsync: mockToggleSubscriptionMutateAsync,
    isPending: false,
  }),
}));

function LocationDisplay() {
  const location = useLocation();
  return <span data-testid="loc">{`${location.pathname}${location.search}`}</span>;
}

describe('media helpers', () => {
  it('formats file sizes and builds sanitized user-scoped storage paths', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(1024 * 512)).toBe('512.0 KB');
    expect(formatFileSize(1024 * 1024 * 12.5)).toBe('12.5 MB');

    const path = buildStorageObjectPath('user-42', 'My Clip (1).mp4');
    expect(path.startsWith('user-42/')).toBe(true);
    expect(path.endsWith('-my-clip-1-.mp4')).toBe(true);

    expect(
      extractStoragePathFromPublicUrl(
        'https://xyz.supabase.co/storage/v1/object/public/videos/u1/abc-clip.mp4',
        'videos',
      ),
    ).toBe('u1/abc-clip.mp4');
    expect(extractStoragePathFromPublicUrl('https://other.example.com/a.mp4', 'videos')).toBeNull();
  });
});

describe('Upload page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUploadState.isUploading = false;
    mockUploadState.progress = 0;
    mockUploadState.statusText = '';
    mockUploadState.error = null;
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'creator@example.com' },
      profile: { id: 'user-1', display_name: 'Creator', avatar_url: null },
    });
  });

  it('validates file types, submits valid video, and redirects to new watch page', async () => {
    const user = userEvent.setup();
    mockUploadFn.mockResolvedValue('new-vid-99');

    const { container } = render(
      <MemoryRouter initialEntries={['/upload']}>
        <Routes>
          <Route path="/upload" element={<Upload />} />
          <Route path="/watch/:id" element={<LocationDisplay />} />
        </Routes>
      </MemoryRouter>,
    );

    const publishBtn = screen.getByRole('button', { name: 'Publish' });
    expect(publishBtn).toBeDisabled();

    const videoInput = container.querySelector('#upload-video-file') as HTMLInputElement;
    const badFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(videoInput, { target: { files: [badFile] } });
    expect(
      screen.getByText('Unsupported video format. Choose an MP4, WebM, or MOV file.'),
    ).toBeInTheDocument();

    const goodVideo = new File(['video-bytes'], 'demo-reel.mp4', { type: 'video/mp4' });
    fireEvent.change(videoInput, { target: { files: [goodVideo] } });

    await user.click(screen.getByRole('radio', { name: 'Coding' }));
    expect(publishBtn).toBeEnabled();

    await user.click(publishBtn);
    expect(mockUploadFn).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId('loc')).toHaveTextContent('/watch/new-vid-99');
  });

  it('shows progress bar and cancel button while uploading', async () => {
    const user = userEvent.setup();
    mockUploadState.isUploading = true;
    mockUploadState.progress = 42;
    mockUploadState.statusText = 'Uploading video...';

    const { container } = render(
      <MemoryRouter initialEntries={['/upload']}>
        <Upload />
      </MemoryRouter>,
    );

    const videoInput = container.querySelector('#upload-video-file') as HTMLInputElement;
    const goodVideo = new File(['video-bytes'], 'clip.mp4', { type: 'video/mp4' });
    fireEvent.change(videoInput, { target: { files: [goodVideo] } });

    expect(screen.getByText('42%')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel upload' }));
    expect(mockCancelUploadFn).toHaveBeenCalledTimes(1);
  });
});

describe('Library, Subscriptions, Channel, and Settings pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAuth.mockReturnValue({
      user: { id: 'user-1', email: 'creator@example.com' },
      profile: { id: 'user-1', display_name: 'Creator One', avatar_url: null },
    });
  });

  it('renders Library watch history and my uploads with edit & delete actions', async () => {
    const user = userEvent.setup();
    const myVideo = { ...SAMPLE_VIDEOS[0]!, id: 'real-1', isSample: false };
    mockUseMyWatchHistory.mockReturnValue({
      isLoading: false,
      isError: false,
      data: [myVideo],
      refetch: vi.fn(),
    });
    mockUseMyUploads.mockReturnValue({
      isLoading: false,
      isError: false,
      data: [myVideo],
      refetch: vi.fn(),
    });
    mockUpdateVideoMutateAsync.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <Library />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Clear history' }));
    expect(mockClearHistoryMutate).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Edit' }));
    const titleInput = screen.getByLabelText('Title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Updated Video Title');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(mockUpdateVideoMutateAsync).toHaveBeenCalledWith(
      expect.objectContaining({ videoId: 'real-1', title: 'Updated Video Title' }),
    );

    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(screen.getByRole('button', { name: 'Confirm delete' }));
    expect(mockDeleteVideoMutate).toHaveBeenCalledWith(myVideo, expect.any(Object));
  });

  it('renders Subscriptions empty state and channel feed', () => {
    mockUseSubscriptionsFeed.mockReturnValue({
      isLoading: false,
      isError: false,
      data: { channels: [], videos: [] },
      refetch: vi.fn(),
    });

    const { rerender } = render(
      <MemoryRouter>
        <Subscriptions />
      </MemoryRouter>,
    );
    expect(screen.getByText('No subscriptions yet')).toBeInTheDocument();

    mockUseSubscriptionsFeed.mockReturnValue({
      isLoading: false,
      isError: false,
      data: {
        channels: [{ id: 'ch-1', display_name: 'Systems Lab', avatar_url: null, created_at: '' }],
        videos: [SAMPLE_VIDEOS[0]!],
      },
      refetch: vi.fn(),
    });

    rerender(
      <MemoryRouter>
        <Subscriptions />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Systems Lab' })).toHaveAttribute(
      'href',
      '/channel/ch-1',
    );
  });

  it('renders Channel page with subscriber count and Subscribe toggle', async () => {
    const user = userEvent.setup();
    mockUseChannelData.mockReturnValue({
      isLoading: false,
      isError: false,
      data: {
        profile: { id: 'ch-2', display_name: 'Soundcraft', avatar_url: null, created_at: '' },
        videos: [SAMPLE_VIDEOS[1]!],
        isSample: false,
      },
      refetch: vi.fn(),
    });
    mockUseChannelSubscriberCount.mockReturnValue({ data: 350 });
    mockUseIsSubscribed.mockReturnValue({ data: false });
    mockToggleSubscriptionMutateAsync.mockResolvedValue(true);

    render(
      <MemoryRouter initialEntries={['/channel/ch-2']}>
        <Routes>
          <Route path="/channel/:id" element={<Channel />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Soundcraft' })).toBeInTheDocument();
    expect(screen.getByText(/350 subscribers/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Subscribe' }));
    expect(mockToggleSubscriptionMutateAsync).toHaveBeenCalledWith(false);
  });

  it('renders Settings without phone/SMS fields and updates display name', async () => {
    const user = userEvent.setup();
    mockUpdateProfileMutateAsync.mockResolvedValue(undefined);

    render(
      <MemoryRouter>
        <Settings />
      </MemoryRouter>,
    );

    expect(screen.queryByLabelText(/phone/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/sms/i)).not.toBeInTheDocument();

    const nameInput = screen.getByLabelText('Display name');
    await user.clear(nameInput);
    await user.type(nameInput, 'Renamed Channel');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(mockUpdateProfileMutateAsync).toHaveBeenCalledWith({
      displayName: 'Renamed Channel',
      avatarFile: null,
      currentAvatarUrl: null,
    });
    expect(await screen.findByText('Profile updated.')).toBeInTheDocument();
  });
});
