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
 * Busca el vecino más natural en una cuadrícula o menú 2D según posición visual real.
 * Prioriza el desplazamiento estricto en el eje pedido y nunca salta de lado si hay un objetivo arriba/abajo (o izq/der).
 */
export function findSpatialNavTargetIndex(rects, currentIndex, dir, { allowCrossRowHorizontal = true } = {}) {
  if (!Array.isArray(rects) || rects.length === 0) return -1;
  if (!Number.isFinite(currentIndex) || currentIndex < 0 || currentIndex >= rects.length) {
    return 0;
  }

  const isVertical = dir === 'up' || dir === 'down';
  const isHorizontal = dir === 'left' || dir === 'right';
  if (!isVertical && !isHorizontal) return currentIndex;

  const box = (r) => {
    const left = r.left || 0;
    const top = r.top || 0;
    const width = r.width || 0;
    const height = r.height || 0;
    return {
      left,
      top,
      right: left + width,
      bottom: top + height,
      width,
      height,
      cx: left + width / 2,
      cy: top + height / 2,
    };
  };

  const boxes = rects.map(box);
  const cur = boxes[currentIndex];

  let hasSharedRow = false;
  for (let i = 0; i < boxes.length && !hasSharedRow; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const overlapY = Math.min(boxes[i].bottom, boxes[j].bottom) - Math.max(boxes[i].top, boxes[j].top);
      const minH = Math.min(boxes[i].height, boxes[j].height);
      if (minH > 0 && overlapY > minH * 0.35) {
        hasSharedRow = true;
        break;
      }
    }
  }

  if (!hasSharedRow && isHorizontal) return currentIndex;

  let alignedIdx = -1;
  let alignedScore = Infinity;
  let fallbackIdx = -1;
  let fallbackScore = Infinity;

  for (let i = 0; i < boxes.length; i += 1) {
    if (i === currentIndex) continue;
    const cand = boxes[i];

    let primaryCenter = 0;
    let primaryOverlap = 0;
    let minPrimarySize = 0;
    let edgeGap = 0;
    let crossOverlap = 0;
    let crossGap = 0;
    let crossCenter = 0;

    if (isVertical) {
      primaryCenter = dir === 'up' ? cur.cy - cand.cy : cand.cy - cur.cy;
      if (primaryCenter <= 4) continue;

      primaryOverlap = Math.min(cur.bottom, cand.bottom) - Math.max(cur.top, cand.top);
      minPrimarySize = Math.min(cur.height, cand.height);
      if (minPrimarySize > 0 && primaryOverlap > minPrimarySize * 0.35) continue;

      edgeGap = dir === 'up' ? Math.max(0, cur.top - cand.bottom) : Math.max(0, cand.top - cur.bottom);
      crossOverlap = Math.min(cur.right, cand.right) - Math.max(cur.left, cand.left);
      crossGap = crossOverlap > 0 ? 0 : Math.max(cand.left - cur.right, cur.left - cand.right);
      crossCenter = Math.abs(cand.cx - cur.cx);
    } else {
      primaryCenter = dir === 'left' ? cur.cx - cand.cx : cand.cx - cur.cx;
      if (primaryCenter <= 4) continue;

      primaryOverlap = Math.min(cur.right, cand.right) - Math.max(cur.left, cand.left);
      minPrimarySize = Math.min(cur.width, cand.width);
      if (minPrimarySize > 0 && primaryOverlap > minPrimarySize * 0.35) continue;

      edgeGap = dir === 'left' ? Math.max(0, cur.left - cand.right) : Math.max(0, cand.left - cur.right);
      crossOverlap = Math.min(cur.bottom, cand.bottom) - Math.max(cur.top, cand.top);
      crossGap = crossOverlap > 0 ? 0 : Math.max(cand.top - cur.bottom, cur.top - cand.bottom);
      crossCenter = Math.abs(cand.cy - cur.cy);
    }

    if (crossOverlap > 0) {
      const score = edgeGap * 1.6 + primaryCenter + crossCenter * 0.35;
      if (score < alignedScore) {
        alignedScore = score;
        alignedIdx = i;
      }
    } else {
      if (isHorizontal) {
        if (!allowCrossRowHorizontal) {
          if (crossCenter > Math.max(cur.height, cand.height) * 0.75) continue;
        } else if (primaryCenter * 1.35 < crossCenter) {
          continue;
        }
      }
      const crossWeight = isVertical ? 2.8 : 3.5;
      const centerWeight = isVertical ? 0.4 : 0.5;
      const score = edgeGap * 1.2 + primaryCenter + crossGap * crossWeight + crossCenter * centerWeight;
      if (score < fallbackScore) {
        fallbackScore = score;
        fallbackIdx = i;
      }
    }
  }

  if (alignedIdx !== -1) return alignedIdx;
  if (fallbackIdx !== -1) return fallbackIdx;

  // Sin vecinos en esa dirección: envuelve únicamente dentro de la misma fila/columna alineada (o verticalmente en listas de 1 columna)
  let wrapIdx = -1;
  let wrapScore = -Infinity;
  const curCrossSize = isVertical ? cur.width : cur.height;
  const skipCrossAlignWrap = isVertical && !hasSharedRow;

  for (let i = 0; i < boxes.length; i += 1) {
    if (i === currentIndex) continue;
    const cand = boxes[i];
    const crossOverlap = isVertical
      ? Math.min(cur.right, cand.right) - Math.max(cur.left, cand.left)
      : Math.min(cur.bottom, cand.bottom) - Math.max(cur.top, cand.top);
    const crossCenter = isVertical ? Math.abs(cand.cx - cur.cx) : Math.abs(cand.cy - cur.cy);
    const candCrossSize = isVertical ? cand.width : cand.height;

    if (!skipCrossAlignWrap && crossOverlap <= 0 && crossCenter > Math.max(curCrossSize, candCrossSize) * 0.6) continue;

    let distBack = 0;
    if (dir === 'up') distBack = cand.cy - cur.cy;
    else if (dir === 'down') distBack = cur.cy - cand.cy;
    else if (dir === 'left') distBack = cand.cx - cur.cx;
    else if (dir === 'right') distBack = cur.cx - cand.cx;

    if (distBack <= 4) continue;

    const score = distBack - crossCenter * 0.01;
    if (score > wrapScore) {
      wrapScore = score;
      wrapIdx = i;
    }
  }

  return wrapIdx !== -1 ? wrapIdx : currentIndex;
}

export function resolveCardDuelFocusIndex(items, options = {}) {
  if (!Array.isArray(items) || items.length === 0) return -1;

  const {
    duelStatus = 'active',
    turnPhase = 'player',
    isFreshDeal = false,
    prevAnchor = null,
    preserveFocus = true,
  } = options;

  if (duelStatus !== 'active') {
    const rematchIdx = items.findIndex((it) => it.isRematch);
    if (rematchIdx !== -1) return rematchIdx;
    const exitIdx = items.findIndex((it) => it.isExit);
    return exitIdx !== -1 ? exitIdx : -1;
  }

  // Durante el turno rival nunca resaltar HUIR [ESC] por defecto
  if (turnPhase === 'enemy') {
    return -1;
  }

  const firstCardIdx = items.findIndex((it) => it.isCard);
  const endTurnIdx = items.findIndex((it) => it.isEndTurn);
  const safeDefault = firstCardIdx !== -1 ? firstCardIdx : endTurnIdx;

  if (!preserveFocus || isFreshDeal) {
    return safeDefault;
  }

  const anchorStr = typeof prevAnchor === 'string' ? prevAnchor : '';
  if (anchorStr.startsWith('card:')) {
    const exactIdx = items.findIndex((it) => it.anchor === anchorStr);
    if (exactIdx !== -1) return exactIdx;

    const prevCardIdx = Number(anchorStr.slice(5));
    const cardCandidates = items
      .map((it, idx) => ({ it, idx }))
      .filter(({ it }) => it.isCard);
    if (cardCandidates.length > 0 && Number.isFinite(prevCardIdx)) {
      cardCandidates.sort((a, b) => {
        const distA = Math.abs((a.it.cardIndex ?? 0) - prevCardIdx);
        const distB = Math.abs((b.it.cardIndex ?? 0) - prevCardIdx);
        if (distA !== distB) return distA - distB;
        return (a.it.cardIndex ?? 0) - (b.it.cardIndex ?? 0);
      });
      return cardCandidates[0].idx;
    }
    return endTurnIdx !== -1 ? endTurnIdx : -1;
  }

  if (anchorStr === 'id:card-end-turn-btn' && endTurnIdx !== -1) {
    return endTurnIdx;
  }

  return safeDefault;
}
