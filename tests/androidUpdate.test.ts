import { describe, expect, it } from 'vitest';
import {
  isNewerAndroidRelease,
  parseGitHubReleaseToAndroidMeta,
} from '../src/utils/androidUpdate';

describe('parseGitHubReleaseToAndroidMeta', () => {
  it('parses a valid GitHub release with an APK asset and explicit versionCode', () => {
    const meta = parseGitHubReleaseToAndroidMeta({
      tag_name: 'v1.11.0',
      draft: false,
      prerelease: false,
      body: 'versionCode: 12\nبهبود امنیت و عملکرد',
      published_at: '2026-12-14T10:00:00Z',
      assets: [
        {
          name: 'planerjo-v1.11.0.apk',
          size: 8_500_000,
          browser_download_url:
            'https://github.com/nonnoqteh/planerjo/releases/download/v1.11.0/planerjo-v1.11.0.apk',
          updated_at: '2026-12-14T10:01:00Z',
        },
      ],
    });

    expect(meta).toEqual({
      available: true,
      versionCode: 12,
      versionName: '1.11.0',
      releaseNotes: 'بهبود امنیت و عملکرد',
      fileName: 'planerjo-v1.11.0.apk',
      fileSize: 8_500_000,
      updatedAt: '2026-12-14T10:01:00Z',
      downloadPath:
        'https://github.com/nonnoqteh/planerjo/releases/download/v1.11.0/planerjo-v1.11.0.apk',
    });
  });

  it('derives a numeric versionCode from semver when body has no explicit versionCode', () => {
    const meta = parseGitHubReleaseToAndroidMeta({
      tag_name: 'v1.12.3',
      body: 'نسخه جدید',
      assets: [
        {
          name: 'app-debug.apk',
          size: 5_000_000,
          browser_download_url: 'https://github.com/nonnoqteh/planerjo/releases/download/v1.12.3/app-debug.apk',
        },
      ],
    });

    expect(meta.available).toBe(true);
    expect(meta.versionName).toBe('1.12.3');
    expect(meta.versionCode).toBe(11203);
  });

  it('returns available: false when no APK asset exists or release is draft/invalid', () => {
    expect(
      parseGitHubReleaseToAndroidMeta({
        tag_name: 'v1.11.0',
        assets: [{ name: 'source.zip', size: 100, browser_download_url: 'https://example.com/a.zip' }],
      })
    ).toEqual({ available: false });

    expect(
      parseGitHubReleaseToAndroidMeta({
        tag_name: 'v1.11.0',
        draft: true,
        assets: [{ name: 'app.apk', size: 100, browser_download_url: 'https://example.com/a.apk' }],
      })
    ).toEqual({ available: false });

    expect(parseGitHubReleaseToAndroidMeta(null)).toEqual({ available: false });
  });
});

describe('isNewerAndroidRelease', () => {
  it('does not treat same semver without explicit versionCode as newer', () => {
    const meta = parseGitHubReleaseToAndroidMeta({
      tag_name: 'v1.10.0',
      body: 'توضیحات نسخه',
      assets: [
        {
          name: 'planerjo-v1.10.apk',
          size: 7_000_000,
          browser_download_url: 'https://github.com/nonnoqteh/planerjo/releases/download/v1.10.0/planerjo-v1.10.apk',
        },
      ],
    });
    expect(isNewerAndroidRelease(meta, { versionCode: 11, versionName: '1.10' })).toBe(false);
  });

  it('detects newer semver or explicit higher versionCode on same semver', () => {
    const newerSemver = parseGitHubReleaseToAndroidMeta({
      tag_name: 'v1.11.0',
      body: 'نسخه جدید',
      assets: [
        {
          name: 'planerjo-v1.11.apk',
          size: 7_000_000,
          browser_download_url: 'https://github.com/nonnoqteh/planerjo/releases/download/v1.11.0/planerjo-v1.11.apk',
        },
      ],
    });
    expect(isNewerAndroidRelease(newerSemver, { versionCode: 11, versionName: '1.10' })).toBe(true);

    const hotfixSameSemver = parseGitHubReleaseToAndroidMeta({
      tag_name: 'v1.10.0',
      body: 'versionCode: 12\nاصلاح باگ',
      assets: [
        {
          name: 'planerjo-v1.10.apk',
          size: 7_000_000,
          browser_download_url: 'https://github.com/nonnoqteh/planerjo/releases/download/v1.10.0/planerjo-v1.10.apk',
        },
      ],
    });
    expect(isNewerAndroidRelease(hotfixSameSemver, { versionCode: 11, versionName: '1.10' })).toBe(true);
  });
});
