// Shared Community Stories submission contract used by both the browser form
// and the API route, so the Turnstile action cannot drift from the server's
// verification form name.
export const LUCKY_STORY_FORM_NAME = 'lucky-stories';
export const LUCKY_STORY_SUCCESS_PARAM = 'storyShared';
export const LUCKY_STORY_ERROR_PARAM = 'storyError';
export const LUCKY_STORY_DRAFT_KEY =
  'lucky-pick-canada-community-story-draft-v1';

export const LUCKY_STORY_SUCCESS_MESSAGE =
  'Thank you! Your story was shared with the Lucky Pick Canada community.';

export const LUCKY_STORY_ERROR_FALLBACK =
  'We could not share your story right now. Please check your details and try again.';

const MAX_STORY_ERROR_LENGTH = 300;

/** Returns a fresh empty story form. */
export function emptyLuckyStoryForm() {
  return { name: '', location: '', story: '' };
}

/**
 * Builds the post-submission redirect back to the map with the feedback
 * parameter. Submitted name and story text never go into the URL.
 *
 * @param {string|URL} requestUrl - Current request URL.
 * @param {{ error?: string }} [result] - Error message when the submission failed.
 * @returns {URL}
 */
export function buildLuckyStoryRedirectUrl(requestUrl, { error = '' } = {}) {
  const redirectUrl = new URL('/map', requestUrl);
  if (error) {
    redirectUrl.searchParams.set(LUCKY_STORY_ERROR_PARAM, String(error));
  } else {
    redirectUrl.searchParams.set(LUCKY_STORY_SUCCESS_PARAM, '1');
  }
  return redirectUrl;
}

/**
 * Keeps a visitor-facing error message useful and bounded.
 *
 * @param {unknown} value - Raw `storyError` query value.
 * @returns {string}
 */
export function normalizeLuckyStoryError(value) {
  const message =
    typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
  if (!message) return LUCKY_STORY_ERROR_FALLBACK;
  return message.slice(0, MAX_STORY_ERROR_LENGTH);
}

function boundedText(value, maxLength) {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

/**
 * Keeps only the same-length-bounded form fields that can be restored safely.
 *
 * @param {unknown} draft - Candidate draft.
 * @returns {{ name: string, location: string, story: string }}
 */
export function sanitizeLuckyStoryDraft(draft) {
  return {
    name: boundedText(draft?.name, 40),
    location: boundedText(draft?.location, 80),
    story: boundedText(draft?.story, 600),
  };
}

/** Saves the draft for the current browser tab only. */
export function saveLuckyStoryDraft(draft) {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      LUCKY_STORY_DRAFT_KEY,
      JSON.stringify(sanitizeLuckyStoryDraft(draft)),
    );
  } catch {
    // Storage can be unavailable or full; feedback still works without the draft.
  }
}

/** Reads the saved same-tab draft, or null when none is available. */
export function readLuckyStoryDraft() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(LUCKY_STORY_DRAFT_KEY);
    if (!raw) return null;
    return sanitizeLuckyStoryDraft(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Clears the saved same-tab draft after a successful submission. */
export function clearLuckyStoryDraft() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(LUCKY_STORY_DRAFT_KEY);
  } catch {
    // Nothing else to clear when storage is unavailable.
  }
}
