import { describe, expect, it } from 'vitest';
import { resolveContentType } from '../lib/media';

describe('resolveContentType', () => {
  it('keeps the browser-reported type when present', () => {
    expect(resolveContentType({ type: 'video/mp4', name: 'clip.mp4' })).toBe('video/mp4');
  });

  it('falls back to the file extension when the browser reports no type', () => {
    expect(resolveContentType({ type: '', name: 'Clip.MOV' })).toBe('video/quicktime');
    expect(resolveContentType({ type: '', name: 'a.webm' })).toBe('video/webm');
    expect(resolveContentType({ type: '', name: 'pic.jpg' })).toBe('image/jpeg');
    expect(resolveContentType({ type: '', name: 'pic.webp' })).toBe('image/webp');
  });

  it('uses octet-stream for unknown extensions', () => {
    expect(resolveContentType({ type: '', name: 'notes.txt' })).toBe('application/octet-stream');
  });
});
