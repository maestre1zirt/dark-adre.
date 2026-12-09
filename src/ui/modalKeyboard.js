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

/**
 * Busca el vecino más natural en una cuadrícula 2D según posición visual real.
 */
export function findSpatialNavTargetIndex(rects, currentIndex, dir) {
  if (!Array.isArray(rects) || rects.length === 0) return -1;
  if (!Number.isFinite(currentIndex) || currentIndex < 0 || currentIndex >= rects.length) {
    return 0;
  }

  const center = (r) => ({
    cx: (r.left || 0) + (r.width || 0) / 2,
    cy: (r.top || 0) + (r.height || 0) / 2,
    halfCross: dir === 'up' || dir === 'down' ? (r.width || 0) / 2 : (r.height || 0) / 2,
  });

  const cur = center(rects[currentIndex]);
  let bestIdx = -1;
  let bestScore = Infinity;

  for (let i = 0; i < rects.length; i += 1) {
    if (i === currentIndex) continue;
    const cand = center(rects[i]);

    let primary = 0;
    let cross = 0;
    if (dir === 'up') {
      primary = cur.cy - cand.cy;
      cross = Math.abs(cand.cx - cur.cx);
    } else if (dir === 'down') {
      primary = cand.cy - cur.cy;
      cross = Math.abs(cand.cx - cur.cx);
    } else if (dir === 'left') {
      primary = cur.cx - cand.cx;
      cross = Math.abs(cand.cy - cur.cy);
    } else if (dir === 'right') {
      primary = cand.cx - cur.cx;
      cross = Math.abs(cand.cy - cur.cy);
    } else {
      continue;
    }

    if (primary <= 4) continue;

    // Penaliza desplazamiento cruzado, suavizando cuando los elementos están alineados dentro de su propio ancho/alto
    const alignedCross = Math.max(0, cross - Math.max(cur.halfCross, cand.halfCross) * 0.45);
    const score = primary + alignedCross * 2.4;
    if (score < bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  if (bestIdx !== -1) return bestIdx;

  // Sin vecinos en esa dirección: envuelve en la misma fila/columna si hay otro elemento alineado
  let wrapIdx = -1;
  let wrapScore = -Infinity;
  for (let i = 0; i < rects.length; i += 1) {
    if (i === currentIndex) continue;
    const cand = center(rects[i]);
    const cross =
      dir === 'up' || dir === 'down'
        ? Math.abs(cand.cx - cur.cx)
        : Math.abs(cand.cy - cur.cy);
    if (cross > 44) continue;

    let distBack = 0;
    if (dir === 'up') distBack = cand.cy - cur.cy;
    else if (dir === 'down') distBack = cur.cy - cand.cy;
    else if (dir === 'left') distBack = cand.cx - cur.cx;
    else if (dir === 'right') distBack = cur.cx - cand.cx;

    if (distBack > wrapScore) {
      wrapScore = distBack;
      wrapIdx = i;
    }
  }

  return wrapIdx !== -1 ? wrapIdx : currentIndex;
}
