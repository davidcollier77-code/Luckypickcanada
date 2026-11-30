/**
 * Minimal GitHub REST client for the tracking issue.
 *
 * Only the four operations the monitor needs are implemented, with the
 * token read from the environment by the caller. No dependency is added; the
 * runtime's built-in fetch is used.
 */

const API_BASE = 'https://api.github.com';
const API_VERSION = '2022-11-28';

export class GitHubApiError extends Error {
  constructor(method, endpoint, status, detail) {
    super(`GitHub API ${method} ${endpoint} failed with ${status}: ${detail}`);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export function createGitHubClient({ token, repository, fetchImpl = globalThis.fetch }) {
  if (!token) throw new Error('A GitHub token is required to synchronise the tracking issue.');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository ?? '')) {
    throw new Error('GITHUB_REPOSITORY must be given as owner/repo.');
  }

  async function request(method, endpoint, body) {
    const response = await fetchImpl(`${API_BASE}${endpoint}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': API_VERSION,
        'User-Agent': 'luckypickcanada-accessibility-monitor',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });

    const text = await response.text();
    let payload = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }

    if (!response.ok) {
      const detail =
        payload && typeof payload === 'object'
          ? payload.message ?? JSON.stringify(payload).slice(0, 300)
          : String(payload ?? response.statusText).slice(0, 300);
      throw new GitHubApiError(method, endpoint, response.status, detail);
    }

    return payload;
  }

  /**
   * Finds the single tracking issue by exact title.
   *
   * The search API is used first because the repository has thousands of pull
   * requests and issues; an exact-title match is required so a similar title
   * cannot be mistaken for the tracker.
   */
  async function findTrackingIssue(title) {
    const query = `repo:${repository} is:issue in:title "${title}"`;
    const result = await request(
      'GET',
      `/search/issues?q=${encodeURIComponent(query)}&per_page=20&sort=created&order=asc`,
    );
    let matches = (result?.items ?? []).filter((item) => item.title === title);
    if (matches.length === 0) {
      // The search index lags behind a newly created issue. List the most
      // recent issues directly before concluding the tracker does not exist.
      const recent = await request(
        'GET',
        `/repos/${repository}/issues?state=all&per_page=100&sort=created&direction=desc`,
      );
      matches = (Array.isArray(recent) ? recent : []).filter(
        (item) => !item.pull_request && item.title === title,
      );
    }
    if (matches.length === 0) return null;

    const open = matches.filter((item) => item.state === 'open');
    const chosen = open[0] ?? matches[0];
    return {
      number: chosen.number,
      state: chosen.state,
      title: chosen.title,
      body: chosen.body ?? '',
      html_url: chosen.html_url,
    };
  }

  const createIssue = (title, body) =>
    request('POST', `/repos/${repository}/issues`, { title, body });

  const updateIssue = (number, patch) =>
    request('PATCH', `/repos/${repository}/issues/${number}`, patch);

  const comment = (number, body) =>
    request('POST', `/repos/${repository}/issues/${number}/comments`, { body });

  return { findTrackingIssue, createIssue, updateIssue, comment };
}
