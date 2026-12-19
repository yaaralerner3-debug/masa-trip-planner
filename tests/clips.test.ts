import { describe, it, expect } from 'vitest';
import { parseClipUrl, nearestPlace } from '../src/services/clips';

describe('parseClipUrl', () => {
  it('instagram reel / post with tracking params', () => {
    const r = parseClipUrl('https://www.instagram.com/reel/C9xYz_12-ab/?igsh=MTN3') as any;
    expect(r.platform).toBe('instagram');
    expect(r.embed).toBe('https://www.instagram.com/p/C9xYz_12-ab/embed/captioned/');
    expect((parseClipUrl('https://instagram.com/someuser/p/ABC123/') as any).embed).toContain('/p/ABC123/');
  });
  it('rejects profile links with a helpful message', () => {
    expect('error' in parseClipUrl('https://www.instagram.com/natgeo/')).toBe(true);
  });
  it('youtube shorts and youtu.be', () => {
    expect((parseClipUrl('https://youtube.com/shorts/abcDEF12345') as any).embed).toBe('https://www.youtube.com/embed/abcDEF12345');
    expect((parseClipUrl('https://youtu.be/abcDEF12345?t=3') as any).embed).toBe('https://www.youtube.com/embed/abcDEF12345');
  });
  it('tiktok full link', () => {
    expect((parseClipUrl('https://www.tiktok.com/@a.b/video/7301234567890123456') as any).embed).toContain('7301234567890123456');
  });
  it('nearest place snaps a map click to a destination', () => {
    expect(nearestPlace(18.79, 98.98)?.id).toBe('chiang-mai');
    expect(nearestPlace(0, -150)).toBeNull();
  });
});
