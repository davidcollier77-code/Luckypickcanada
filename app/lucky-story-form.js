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

// Only messages produced by story validation, spam protection and story saves
// can be shown. Unknown query values fall back to the generic message so a
// crafted link cannot impersonate an official application alert.
export const LUCKY_STORY_ALLOWED_ERRORS = Object.freeze([
  'Name is required.',
  'Name must be at least 2 characters.',
  'Name cannot include HTML, scripts, or embedded code.',
  'Name cannot include links.',
  'Province or territory is required.',
  'Province or territory cannot include HTML, scripts, or embedded code.',
  'Province or territory cannot include links.',
  'Lucky story is required.',
  'Lucky story must be at least 20 characters.',
  'Lucky story cannot include HTML, scripts, or embedded code.',
  'Lucky story cannot include links.',
  'Please select a valid province or territory.',
  'The Lucky Community Stories database is not configured yet.',
  'Unable to share your lucky story.',
  'Too many submissions were detected. Please try again in about an hour.',
  'Unable to accept this submission.',
  'Too many submissions. Please try again in about an hour.',
  'This form is temporarily unavailable. Please try again later.',
  'Complete the spam check and try again.',
  'Unable to verify the spam check. Please try again.',
  'Spam check failed. Please try again.',
  'This looks like a duplicate submission. Please wait a few minutes before trying again.',
]);

const allowedStoryErrors = new Set(LUCKY_STORY_ALLOWED_ERRORS);
const MAX_STORY_ERROR_LENGTH = 300;

function boundedStoryErrorText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, MAX_STORY_ERROR_LENGTH);
}

/** Returns a fresh empty story form. */
export function emptyLuckyStoryForm() {
  return { name: '', location: '', story: '' };
}

/**
 * Builds the post-submission redirect back to the map with the feedback
 * parameter. Submitted name and story text never go into the URL.
 *
 * @param {string|URL} requestUrl - Current request URL.
 * @param {{ error?: string }} [result] - Error value when the submission failed.
 * @returns {URL}
 */
export function buildLuckyStoryRedirectUrl(requestUrl, { error = '' } = {}) {
  const redirectUrl = new URL('/map', requestUrl);
  if (error) {
    redirectUrl.searchParams.set(
      LUCKY_STORY_ERROR_PARAM,
      normalizeLuckyStoryError(error),
    );
  } else {
    redirectUrl.searchParams.set(LUCKY_STORY_SUCCESS_PARAM, '1');
  }
  return redirectUrl;
}

/**
 * Keeps a visitor-facing error message useful, bounded and on the allowlist.
 *
 * @param {unknown} value - Raw `storyError` query value.
 * @returns {string}
 */
export function normalizeLuckyStoryError(value) {
  const message = boundedStoryErrorText(value);
  return allowedStoryErrors.has(message) ? message : LUCKY_STORY_ERROR_FALLBACK;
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
