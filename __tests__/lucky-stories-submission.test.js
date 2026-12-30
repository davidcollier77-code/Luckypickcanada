// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createLuckyStory: vi.fn(),
  validatePublicFormSubmission: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('../app/lucky-stories', () => ({
  createLuckyStory: mocks.createLuckyStory,
  getLuckyStoryMap: vi.fn(),
  parseLuckyStoriesQuery: vi.fn(),
}));
vi.mock('../app/spam-protection', () => ({
  validatePublicFormSubmission: mocks.validatePublicFormSubmission,
}));

import { POST } from '../app/api/lucky-stories/route.js';
import {
  LUCKY_STORY_ERROR_FALLBACK,
  LUCKY_STORY_FORM_NAME,
  buildLuckyStoryRedirectUrl,
  normalizeLuckyStoryError,
  sanitizeLuckyStoryDraft,
} from '../app/lucky-story-form';

const mapSource = fs.readFileSync(
  path.resolve(process.cwd(), 'app/lucky-map-of-canada/lucky-map-of-canada.js'),
  'utf8',
);
const routeSource = fs.readFileSync(
  path.resolve(process.cwd(), 'app/api/lucky-stories/route.js'),
  'utf8',
);

const STORY = 'A memorable lucky moment shared with the Canadian community.';

function createStoryRequest(fields = {}) {
  const formData = new FormData();
  const values = {
    name: 'Jane',
    location: 'Nova Scotia',
    story: STORY,
    website: '',
    'cf-turnstile-response': 'test-token',
    ...fields,
  };
  for (const [key, value] of Object.entries(values)) formData.set(key, value);
  return new Request('https://luckypickcanada.ca/api/lucky-stories', {
    method: 'POST',
    body: formData,
  });
}

describe('Community Stories submission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.validatePublicFormSubmission.mockResolvedValue({ ok: true });
    mocks.createLuckyStory.mockResolvedValue({ ok: true });
  });

  it('accepts a valid story with the shared Turnstile form name and redirects to the map success state', async () => {
    const response = await POST(createStoryRequest());

    expect(response.status).toBe(303);
    expect(response.headers.get('location')).toBe(
      'https://luckypickcanada.ca/map?storyShared=1',
    );
    expect(mocks.validatePublicFormSubmission).toHaveBeenCalledWith(
      expect.objectContaining({
        formName: LUCKY_STORY_FORM_NAME,
        duplicateFields: ['Jane', 'Nova Scotia', STORY],
      }),
    );
    expect(LUCKY_STORY_FORM_NAME).toBe('lucky-stories');
    expect(mocks.createLuckyStory).toHaveBeenCalledWith({
      name: 'Jane',
      location: 'Nova Scotia',
      story: STORY,
    });
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(1, '/map');
    expect(mocks.revalidatePath).toHaveBeenNthCalledWith(
      2,
      '/where-luck-has-been-found-in-canada',
    );
  });

  it('redirects a rejected spam check back to the story form with a useful storyError', async () => {
    mocks.validatePublicFormSubmission.mockResolvedValue({
      ok: false,
      error: 'Spam check failed. Please try again.',
    });

    const response = await POST(createStoryRequest());
    const location = new URL(response.headers.get('location'));

    expect(response.status).toBe(303);
    expect(location.pathname).toBe('/map');
    expect(location.searchParams.get('storyError')).toBe(
      'Spam check failed. Please try again.',
    );
    expect(location.searchParams.get('storyShared')).toBeNull();
    expect(mocks.createLuckyStory).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('redirects a failed story save back to the story form with storyError', async () => {
    mocks.createLuckyStory.mockResolvedValue({
      error: 'Unable to share your lucky story.',
    });

    const response = await POST(createStoryRequest());
    const location = new URL(response.headers.get('location'));

    expect(response.status).toBe(303);
    expect(location.pathname).toBe('/map');
    expect(location.searchParams.get('storyError')).toBe(
      'Unable to share your lucky story.',
    );
    expect(location.searchParams.get('storyShared')).toBeNull();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('bounds the redirect error and replaces an unknown server error with the fallback', async () => {
    mocks.createLuckyStory.mockResolvedValue({
      error: `Internal failure: ${'x'.repeat(400)}`,
    });

    const response = await POST(createStoryRequest());
    const location = new URL(response.headers.get('location'));

    expect(response.status).toBe(303);
    expect(location.searchParams.get('storyError')).toBe(
      LUCKY_STORY_ERROR_FALLBACK,
    );
    expect(location.toString()).not.toContain('Internal failure');
    expect(location.toString().length).toBeLessThan(250);
  });
});

describe('Community Stories shared form contract', () => {
  it('keeps the client Turnstile action aligned with the server verification name', () => {
    expect(mapSource).toContain('action={LUCKY_STORY_FORM_NAME}');
    expect(mapSource).not.toContain('action="lucky-story"');
    expect(routeSource).toContain('formName: LUCKY_STORY_FORM_NAME');
    expect(routeSource).not.toContain("formName: 'lucky-stories'");
  });

  it('wires visible feedback and same-tab draft handling into the map form', () => {
    expect(mapSource).toContain('params.get(LUCKY_STORY_SUCCESS_PARAM)');
    expect(mapSource).toContain('params.get(LUCKY_STORY_ERROR_PARAM)');
    expect(mapSource).toContain('data-testid="story-form-feedback"');
    expect(mapSource).toContain(
      "role={storyFeedback.type === 'error' ? 'alert' : 'status'}",
    );
    expect(mapSource).toContain('saveLuckyStoryDraft(storyForm)');
    expect(mapSource).toContain('readLuckyStoryDraft()');
    expect(mapSource).toContain('clearLuckyStoryDraft()');
  });

  it('builds map feedback redirects without putting story text in the URL', () => {
    const success = buildLuckyStoryRedirectUrl(
      'https://luckypickcanada.ca/api/lucky-stories?x=1',
    );
    expect(success.toString()).toBe(
      'https://luckypickcanada.ca/map?storyShared=1',
    );

    const failed = buildLuckyStoryRedirectUrl(
      'https://luckypickcanada.ca/api/lucky-stories',
      {
        error: 'Spam check failed.\nPlease try again.',
      },
    );
    expect(failed.pathname).toBe('/map');
    expect(failed.searchParams.get('storyError')).toBe(
      'Spam check failed. Please try again.',
    );
    expect(failed.searchParams.get('storyShared')).toBeNull();

    const forged = buildLuckyStoryRedirectUrl(
      'https://luckypickcanada.ca/api/lucky-stories',
      {
        error: 'Pay an urgent fee at evil.example to unlock your story.',
      },
    );
    expect(forged.searchParams.get('storyError')).toBe(
      LUCKY_STORY_ERROR_FALLBACK,
    );

    const oversized = buildLuckyStoryRedirectUrl(
      'https://luckypickcanada.ca/api/lucky-stories',
      {
        error: `Spam check failed. Please try again.${'x'.repeat(400)}`,
      },
    );
    expect(oversized.searchParams.get('storyError')).toBe(
      LUCKY_STORY_ERROR_FALLBACK,
    );
    expect(oversized.toString().length).toBeLessThan(250);
  });

  it('accepts only allowlisted feedback messages and keeps bounded draft fields', () => {
    expect(normalizeLuckyStoryError('   ')).toBe(LUCKY_STORY_ERROR_FALLBACK);
    expect(
      normalizeLuckyStoryError('Spam check failed.\nPlease try again.'),
    ).toBe('Spam check failed. Please try again.');
    expect(normalizeLuckyStoryError('x'.repeat(400))).toBe(
      LUCKY_STORY_ERROR_FALLBACK,
    );
    expect(
      normalizeLuckyStoryError(
        'Pay an urgent fee at evil.example to unlock your story.',
      ),
    ).toBe(LUCKY_STORY_ERROR_FALLBACK);
    expect(
      sanitizeLuckyStoryDraft({
        name: 'a'.repeat(50),
        location: 7,
        story: 'b'.repeat(700),
      }),
    ).toEqual({
      name: 'a'.repeat(40),
      location: '',
      story: 'b'.repeat(600),
    });
  });
});
