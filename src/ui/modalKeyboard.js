export function getModalNavDelta(key) {
  const k = String(key || '').toLowerCase();
  if (k === 'arrowup' || k === 'w' || k === 'arrowleft' || k === 'a') return -1;
  if (k === 'arrowdown' || k === 's' || k === 'arrowright' || k === 'd') return 1;
  return 0;
}

export function isModalConfirmKey(key) {
  const k = String(key || '').toLowerCase();
  return k === 'enter' || k === ' ';
}

export function getNextModalFocusIndex(count, currentIndex, delta) {
  if (!Number.isFinite(count) || count <= 0) return -1;
  if (!Number.isFinite(currentIndex) || currentIndex < 0 || currentIndex >= count) {
    return delta < 0 ? count - 1 : 0;
  }
  return (((currentIndex + delta) % count) + count) % count;
}

export function getInitialModalFocusIndex(items) {
  if (!Array.isArray(items) || items.length === 0) return -1;
  const firstPrimary = items.findIndex((item) => item && !item.disabled && item.isPrimary);
  if (firstPrimary !== -1) return firstPrimary;
  return items.findIndex((item) => item && !item.disabled);
}
