function cryptoId() {
  return `x${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function num(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return min;
  return Math.min(max, Math.max(min, parsed));
}

function whole(value, min = 0, max = Number.MAX_SAFE_INTEGER) {
  return Math.round(num(value, min, max));
}

function decimal(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(num(value) * factor) / factor;
}

function ceilUnits(value) {
  const amount = num(value);
  if (!amount) return 0;
  const nearest = Math.round(amount);
  return Math.max(1, Math.abs(amount - nearest) <= Number.EPSILON * Math.max(1, amount) * 8 ? nearest : Math.ceil(amount));
}

function copy(value) {
  return JSON.parse(JSON.stringify(value));
}

function fmt(value, max = 2) {
  return new Intl.NumberFormat('it-IT', { maximumFractionDigits: max }).format(Number(value) || 0);
}

function motionBehavior() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
}

function euro(value) {
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(Number(value) || 0);
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

function eventMapUrl(value) {
  const query = String(value || '').trim();
  return query ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query) : '';
}

function formatEventDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? value.split('-').reverse().join('/')
    : '';
}
