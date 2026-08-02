// utils.js — shared utility functions

/** Format a numeric value to fixed decimals, or return '—' */
export function fmt(val, decimals = 2) {
  const n = parseFloat(val);
  return isNaN(n) ? '—' : n.toFixed(decimals);
}

/** Set the status bar content and class */
export function setStatus(id, html, cls = '') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `status-bar ${cls}`;
  el.innerHTML = html;
}

/** Show a loading spinner with a message */
export function statusLoading(id, msg) {
  setStatus(id, `<span class="spinner"></span> ${msg}`, 'loading');
}

/** Show an error message */
export function statusError(id, msg) {
  setStatus(id, msg, 'error');
}

/** Clear status */
export function statusClear(id) {
  setStatus(id, '');
}

/** Truncate a string to maxLen with ellipsis */
export function truncate(str, maxLen) {
  return str && str.length > maxLen ? str.slice(0, maxLen - 1) + '…' : str;
}

/** Clamp a value between min and max */
export function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}
