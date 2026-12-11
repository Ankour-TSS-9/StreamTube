import type { VideoCategory, VideoWithChannel } from '../types/database';

function makePosterSvg(title: string, category: VideoCategory, accentShade = '#C8372D'): string {
  const safeTitle = title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .slice(0, 42);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720">
    <rect width="1280" height="720" fill="#141416"/>
    <rect x="0" y="0" width="1280" height="720" fill="url(#g)"/>
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#1C1C1F"/>
        <stop offset="100%" stop-color="#0B0B0C"/>
      </linearGradient>
    </defs>
    <circle cx="1040" cy="180" r="140" fill="${accentShade}" fill-opacity="0.16"/>
    <rect x="72" y="540" width="110" height="28" rx="14" fill="${accentShade}" fill-opacity="0.9"/>
    <text x="127" y="559" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="700" fill="#FFFFFF">${category.toUpperCase()}</text>
    <text x="72" y="616" font-family="Inter,Arial,sans-serif" font-size="36" font-weight="700" fill="#F2F2F3">${safeTitle}</text>
    <text x="72" y="654" font-family="Inter,Arial,sans-serif" font-size="18" fill="#9A9AA2">StreamTube Sample Preview</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const NOW = new Date('2026-12-09T12:00:00Z').getTime();
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

export const SAMPLE_VIDEOS: VideoWithChannel[] = [
  {
    id: 'sample-1',
    owner_id: 'sample-channel-1',
    title: 'Designing Low-Latency Audio Engines in Rust',
    description:
      'A deep dive into lock-free ring buffers, SIMD mixing pipelines, and real-time scheduling constraints for studio-grade sound tools.',
    thumbnail_url: makePosterSvg('Low-Latency Audio Engines in Rust', 'Coding'),
    video_url: '',
    category: 'Coding',
    view_count: 142_800,
    like_count: 9_420,
    duration_seconds: 1_124,
    created_at: daysAgo(2),
    profiles: { id: 'sample-channel-1', display_name: 'Systems Lab', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-2',
    owner_id: 'sample-channel-2',
    title: 'Analog Tape Echoes: Inside a Tokyo Mastering Studio',
    description:
      'Walk through custom console routing, spring reverbs, and subtle harmonic saturation techniques used in modern ambient records.',
    thumbnail_url: makePosterSvg('Inside a Tokyo Mastering Studio', 'Music'),
    video_url: '',
    category: 'Music',
    view_count: 389_500,
    like_count: 24_100,
    duration_seconds: 865,
    created_at: daysAgo(4),
    profiles: { id: 'sample-channel-2', display_name: 'Soundcraft', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-3',
    owner_id: 'sample-channel-3',
    title: 'How Frame Pacing Shapes Competitive Sim Racing',
    description:
      'Analyzing GPU render queues, input latency, and monitor refresh cadence across modern motorsport simulators.',
    thumbnail_url: makePosterSvg('Frame Pacing in Sim Racing', 'Gaming'),
    video_url: '',
    category: 'Gaming',
    view_count: 96_200,
    like_count: 5_310,
    duration_seconds: 642,
    created_at: daysAgo(6),
    profiles: { id: 'sample-channel-3', display_name: 'Apex Telemetry', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-4',
    owner_id: 'sample-channel-4',
    title: 'Global Subsea Cable Routes Explained',
    description:
      'How undersea fiber-optic networks carry 99% of intercontinental internet traffic, and how repair vessels maintain them.',
    thumbnail_url: makePosterSvg('Global Subsea Cable Routes', 'News'),
    video_url: '',
    category: 'News',
    view_count: 1_240_000,
    like_count: 68_400,
    duration_seconds: 952,
    created_at: daysAgo(9),
    profiles: { id: 'sample-channel-4', display_name: 'Meridian Brief', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-5',
    owner_id: 'sample-channel-5',
    title: 'Tactical Breakdown: High-Press Triggers in Modern Football',
    description:
      'Tracing pitch geometry, passing shadows, and midfield rotation during elite European knockout fixtures.',
    thumbnail_url: makePosterSvg('High-Press Triggers in Football', 'Sports'),
    video_url: '',
    category: 'Sports',
    view_count: 512_000,
    like_count: 31_200,
    duration_seconds: 738,
    created_at: daysAgo(11),
    profiles: { id: 'sample-channel-5', display_name: 'Touchline Film', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-6',
    owner_id: 'sample-channel-1',
    title: 'Zero-Copy Postgres Streaming with Logical Replication',
    description:
      'Building resilient change-data-capture pipelines from WAL slots to analytical object storage without polling.',
    thumbnail_url: makePosterSvg('Postgres Logical Replication', 'Coding'),
    video_url: '',
    category: 'Coding',
    view_count: 74_300,
    like_count: 4_890,
    duration_seconds: 1_410,
    created_at: daysAgo(15),
    profiles: { id: 'sample-channel-1', display_name: 'Systems Lab', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-7',
    owner_id: 'sample-channel-2',
    title: 'Minimalist Modular Synth Session — 45 Minutes Live',
    description:
      'Recorded direct to two-track tape using West Coast oscillators, resonant low-pass gates, and gentle stereo delay.',
    thumbnail_url: makePosterSvg('Minimalist Modular Synth Session', 'Music'),
    video_url: '',
    category: 'Music',
    view_count: 205_900,
    like_count: 16_700,
    duration_seconds: 2_715,
    created_at: daysAgo(20),
    profiles: { id: 'sample-channel-2', display_name: 'Soundcraft', avatar_url: null },
    isSample: true,
  },
  {
    id: 'sample-8',
    owner_id: 'sample-channel-3',
    title: 'Lighting Architecture in Unreal Engine Without Raytracing',
    description:
      'Baking bounce lightmaps, volumetric fog cards, and subtle color grading for steady 120 FPS performance.',
    thumbnail_url: makePosterSvg('Lighting Architecture Without RT', 'Gaming'),
    video_url: '',
    category: 'Gaming',
    view_count: 163_400,
    like_count: 11_050,
    duration_seconds: 1_045,
    created_at: daysAgo(24),
    profiles: { id: 'sample-channel-3', display_name: 'Apex Telemetry', avatar_url: null },
    isSample: true,
  },
];
