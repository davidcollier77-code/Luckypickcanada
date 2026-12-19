// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startLuckyStoriesRefresh } from '../app/lucky-map-of-canada/lucky-stories-refresh';

const mapData = {
  stories: [],
  provinceCounts: {},
  totalStories: 0,
  provincesWithStories: 0,
  isConfigured: true,
};

describe('Lucky Map live story refresh', () => {
  let stopRefresh;

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    stopRefresh?.();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('uses a stable no-store URL and skips polls while a request is pending', async () => {
    let resolveInitialRequest;
    const initialRequest = new Promise((resolve) => {
      resolveInitialRequest = resolve;
    });
    const makeResponse = () => ({
      ok: true,
      json: vi.fn().mockResolvedValue(mapData),
    });
    const setMapData = vi.fn();
    const fetchMock = vi.fn()
      .mockReturnValueOnce(initialRequest)
      .mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(mapData) });
    vi.stubGlobal('fetch', fetchMock);

    stopRefresh = startLuckyStoriesRefresh(setMapData);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/lucky-stories?summary=1', { cache: 'no-store' });

    // Two intervals pass while the initial response is still pending. Neither may start a second request.
    vi.advanceTimersByTime(120_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    resolveInitialRequest(makeResponse());
    await initialRequest;
    await vi.waitFor(() => expect(setMapData).toHaveBeenCalledWith(mapData));

    // Once the request settles, the next regular poll may run normally.
    vi.advanceTimersByTime(60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenLastCalledWith('/api/lucky-stories?summary=1', { cache: 'no-store' });
  });

  it('refreshes the bounded summary for the active 24-hour window', () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(mapData) });
    vi.stubGlobal('fetch', fetchMock);

    stopRefresh = startLuckyStoriesRefresh(vi.fn(), { getQueryParams: () => ({ hours: '24' }) });

    expect(fetchMock).toHaveBeenCalledWith('/api/lucky-stories?summary=1&hours=24', { cache: 'no-store' });
  });

  it('ignores a superseded summary response after the active timeframe changes', async () => {
    let resolveStaleRequest;
    const staleRequest = new Promise((resolve) => {
      resolveStaleRequest = resolve;
    });
    const freshData = { ...mapData, totalStories: 2, recentStories: [] };
    const fetchMock = vi.fn()
      .mockReturnValueOnce(staleRequest)
      .mockResolvedValue({ ok: true, json: vi.fn().mockResolvedValue(freshData) });
    vi.stubGlobal('fetch', fetchMock);
    const setMapData = vi.fn();

    stopRefresh = startLuckyStoriesRefresh(setMapData);
    stopRefresh();
    stopRefresh = startLuckyStoriesRefresh(setMapData, { getQueryParams: () => ({ hours: '24' }) });

    await vi.waitFor(() => expect(setMapData).toHaveBeenCalledWith(freshData));

    resolveStaleRequest({ ok: true, json: vi.fn().mockResolvedValue({ ...mapData, totalStories: 21 }) });
    await staleRequest;
    await Promise.resolve();
    await Promise.resolve();

    expect(setMapData).toHaveBeenCalledTimes(1);
    expect(setMapData).toHaveBeenCalledWith(freshData);
  });
});
