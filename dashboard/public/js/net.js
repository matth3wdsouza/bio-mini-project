// net.js — resilient fetch helpers (abort timeouts, retries, HTTP status errors)

export class HttpError extends Error {
  constructor(status, url) {
    super(`HTTP ${status} for ${url}`);
    this.name = 'HttpError';
    this.status = status;
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

/**
 * fetch() + JSON decoding with an abort timeout, retries and response.ok checking.
 *
 * Options: { method, headers, body, timeoutMs, retries, delayMs }
 *  - retries only on 5xx / network / timeout errors (4xx is returned as-is).
 *  - Throws: HttpError (non-2xx), Error('Timeout…'), TypeError (network), SyntaxError (bad JSON).
 */
export async function fetchJSON(url, opts = {}) {
  const { timeoutMs = 20000, retries = 1, delayMs = 800, method, headers, body } = opts;
  let lastErr;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const ctrl  = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { method, headers, body, signal: ctrl.signal });
      if (!res.ok) {
        const httpErr = new HttpError(res.status, url);
        if (res.status >= 500 && attempt < retries) {
          await sleep(delayMs * (attempt + 1));
          continue;
        }
        throw httpErr;
      }
      return await res.json();
    } catch (err) {
      if (err instanceof HttpError && err.status < 500) throw err;
      lastErr = err.name === 'AbortError'
        ? new Error(`Timeout after ${timeoutMs}ms: ${url}`)
        : err;
      if (attempt < retries) {
        await sleep(delayMs * (attempt + 1));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr;
}

/** POST a JSON payload (e.g. GraphQL) and return parsed JSON */
export function postJSON(url, payload, opts = {}) {
  return fetchJSON(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    ...opts,
  });
}