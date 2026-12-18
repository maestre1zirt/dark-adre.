import { getCardData, getCardRarityInfo, getHighestRarity } from '../data/cards.js';
import { MAX_DECK_SIZE } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

function attachPack3DController(sceneEl, rigEl) {
  let baseRotX = -6;
  let baseRotY = 14;
  let hoverX = 0;
  let hoverY = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartRotX = 0;
  let dragStartRotY = 0;

  const clampX = (deg) => Math.max(-78, Math.min(78, deg));

  const renderTransform = (glareOpacity = 0.35) => {
    const rotX = clampX(baseRotX + hoverX);
    const rotY = baseRotY + hoverY;
    rigEl.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
    sceneEl.style.setProperty('--pack-glare-opacity', glareOpacity.toFixed(2));
  };

  const updateGlare = (nx, ny, opacity) => {
    const px = 50 + nx * 38;
    const py = 50 + ny * 38;
    sceneEl.style.setProperty('--pack-glare-x', `${px.toFixed(1)}%`);
    sceneEl.style.setProperty('--pack-glare-y', `${py.toFixed(1)}%`);
    renderTransform(opacity);
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    isDragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartRotX = baseRotX;
    dragStartRotY = baseRotY;
    hoverX = 0;
    hoverY = 0;
    sceneEl.classList.add('is-dragging');
    sceneEl.setPointerCapture?.(e.pointerId);
    renderTransform(0.95);
  };

  const onPointerMove = (e) => {
    const rect = sceneEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));

    if (isDragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      baseRotY = dragStartRotY + dx * 0.72;
      baseRotX = clampX(dragStartRotX - dy * 0.52);
      updateGlare(Math.sin((baseRotY * Math.PI) / 180), Math.sin((baseRotX * Math.PI) / 180), 0.95);
      return;
    }

    hoverX = -ny * 18;
    hoverY = nx * 22;
    updateGlare(nx, ny, 0.85);
  };

  const onPointerLeave = () => {
    if (isDragging) return;
    hoverX = 0;
    hoverY = 0;
    sceneEl.style.setProperty('--pack-glare-x', '50%');
    sceneEl.style.setProperty('--pack-glare-y', '32%');
    renderTransform(0.32);
  };

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    sceneEl.classList.remove('is-dragging');
    if (e?.pointerId !== undefined) {
      try {
        sceneEl.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignorar errores al liberar puntero
      }
    }
    renderTransform(0.42);
  };

  const nudge = (deltaX, deltaY) => {
    hoverX = 0;
    hoverY = 0;
    baseRotX = clampX(baseRotX + deltaX);
    baseRotY += deltaY;
    updateGlare(Math.sin((baseRotY * Math.PI) / 180), Math.sin((baseRotX * Math.PI) / 180), 0.9);
  };

  const reset = () => {
    hoverX = 0;
    hoverY = 0;
    baseRotX = -6;
    baseRotY = 14;
    sceneEl.style.setProperty('--pack-glare-x', '50%');
    sceneEl.style.setProperty('--pack-glare-y', '32%');
    renderTransform(0.35);
  };

  sceneEl.addEventListener('pointerdown', onPointerDown);
  sceneEl.addEventListener('pointermove', onPointerMove);
  sceneEl.addEventListener('pointerleave', onPointerLeave);
  sceneEl.addEventListener('pointerup', endDrag);
  sceneEl.addEventListener('pointercancel', endDrag);

  renderTransform(0.35);

  const destroy = () => {
    sceneEl.removeEventListener('pointerdown', onPointerDown);
    sceneEl.removeEventListener('pointermove', onPointerMove);
    sceneEl.removeEventListener('pointerleave', onPointerLeave);
    sceneEl.removeEventListener('pointerup', endDrag);
    sceneEl.removeEventListener('pointercancel', endDrag);
  };

  return { nudge, reset, destroy };
}

export function renderCardPackModal(container, state, handlers = {}) {
  const {
    title = 'SOBRE DE CARTAS',
    subtitle = 'Gira el sobre en 3D o pulsa ABRIR para revelar tus 3 cartas.',
    rewardLine = '',
    packTier = 'bronze',
    cardIds = [],
    ownedCounts = {},
    deckSize = 12,
    maxDeckSize = MAX_DECK_SIZE,
  } = state;

  const cards = cardIds.map((id) => getCardData(id)).filter(Boolean);
  const bestRarity = getHighestRarity(cards.map((c) => c.id));
  const bestRarityInfo = getCardRarityInfo(bestRarity);

  let phase = 'sealed';
  const revealedSet = new Set();
  const timers = [];
  let pack3d = null;
  let collected = false;

  const trackTimer = (fn, delayMs) => {
    const id = setTimeout(() => {
      const idx = timers.indexOf(id);
      if (idx !== -1) timers.splice(idx, 1);
      fn();
    }, delayMs);
    timers.push(id);
    return id;
  };

  const clearAllTimers = () => {
    while (timers.length > 0) {
      clearTimeout(timers.pop());
    }
  };

  const finishCollect = () => {
    if (collected) return;
    collected = true;
    clearAllTimers();
    pack3d?.destroy();
    handlers.onCollectAll?.(cards.map((c) => c.id));
  };

  const triggerStageShake = (rarity) => {
    const stageEl = container.querySelector('.card-pack-stage');
    if (!stageEl) return;
    stageEl.classList.remove('anim-epic-shake', 'anim-mythic-shake');
    void stageEl.offsetWidth;
    if (rarity === 'mythic') stageEl.classList.add('anim-mythic-shake');
    else if (rarity === 'epic') stageEl.classList.add('anim-epic-shake');
  };

  const revealSlot = (idx) => {
    if (phase !== 'reveal' || idx < 0 || idx >= cards.length || revealedSet.has(idx)) return;
    revealedSet.add(idx);
    const card = cards[idx];
    const rarity = card.rarity || 'common';
    const slotEl = container.querySelector(`[data-reveal-slot="${idx}"]`);
    if (slotEl) {
      slotEl.classList.add('is-revealed');
      slotEl.setAttribute('data-revealed', 'true');
      const cardBtn = slotEl.querySelector('[data-reveal-idx]');
      cardBtn?.setAttribute('aria-label', `${card.name} (${getCardRarityInfo(rarity).label})`);
    }
    handlers.onPlaySfx?.(`pack_reveal_${rarity}`);
    if (rarity === 'epic' || rarity === 'mythic') {
      triggerStageShake(rarity);
    }

    if (revealedSet.size >= cards.length) {
      const footerEl = container.querySelector('#card-pack-footer');
      if (footerEl) {
        footerEl.innerHTML = `
          <button id="pack-collect-all-btn" class="retro-btn primary" type="button">
            GUARDAR LAS ${cards.length} CARTAS [ENTER]
          </button>
        `;
        footerEl.querySelector('#pack-collect-all-btn')?.addEventListener('click', finishCollect);
      }
    }
  };

  const revealRemainingCascade = () => {
    if (phase !== 'reveal') return;
    const missing = cards.map((_, idx) => idx).filter((idx) => !revealedSet.has(idx));
    missing.forEach((slotIdx, stepIdx) => {
      trackTimer(() => revealSlot(slotIdx), stepIdx * 240);
    });
  };

  const beginTearPhase = () => {
    if (phase !== 'sealed') return;
    phase = 'tearing';
    pack3d?.reset();
    pack3d?.destroy();
    pack3d = null;

    const stageEl = container.querySelector('.card-pack-stage');
    if (!stageEl) return;

    stageEl.classList.add('is-tearing', `best-rarity-${bestRarity}`);
    if (bestRarity === 'epic' || bestRarity === 'mythic') {
      triggerStageShake(bestRarity);
    }
    handlers.onPlaySfx?.('pack_tear');

    const controlsEl = container.querySelector('#card-pack-footer');
    if (controlsEl) {
      controlsEl.innerHTML = `<span class="pack-tearing-note">RASGANDO SELLO · PRESAGIO ${bestRarityInfo.label}...</span>`;
    }

    trackTimer(() => {
      phase = 'reveal';
      handlers.onPlaySfx?.('card_draw');
      renderRevealPhase();
    }, 820);
  };

  const renderRevealPhase = () => {
    const sparksHtml = Array.from({ length: 14 }, (_, i) => {
      const angle = Math.round((360 / 14) * i);
      const dist = 54 + (i % 3) * 18;
      return `<i class="pack-spark" style="--spark-angle:${angle}deg;--spark-dist:${dist}px;--spark-delay:${(i % 4) * 40}ms;"></i>`;
    }).join('');

    container.innerHTML = `
      <div class="modal-card card-pack-modal card-pack-stage phase-reveal best-rarity-${bestRarity}">
        <div class="modal-title">${title}</div>
        ${rewardLine ? `<div class="card-pack-reward-line">${rewardLine}</div>` : ''}
        <div class="card-pack-subtitle">Pulsa cada carta [1–3] para revelarla · Te quedas las <strong>${cards.length} cartas</strong> · Mazo: <strong>${deckSize}/${maxDeckSize}</strong></div>

        <div class="pack-reveal-grid">
          ${cards
            .map((card, idx) => {
              const rarity = getCardRarityInfo(card.rarity);
              const owned = ownedCounts[card.id] || 0;
              return `
                <div class="pack-reveal-slot rarity-${rarity.id}" data-reveal-slot="${idx}" data-revealed="false" style="--deal-idx:${idx};">
                  <button
                    type="button"
                    class="pack-reveal-card"
                    data-reveal-idx="${idx}"
                    aria-label="Carta oculta ${idx + 1} (${rarity.label})"
                  >
                    <div class="pack-reveal-inner">
                      <div class="pack-reveal-face pack-reveal-back rarity-${rarity.id}">
                        <div class="pack-reveal-back-frame">
                          <img class="pack-reveal-back-logo" src="assets/logo-emblem.jpg" alt="" draggable="false">
                          <span class="rarity-badge rarity-${rarity.id}">${rarity.label}</span>
                          <span class="pack-reveal-hint">PULSA [${idx + 1}]</span>
                        </div>
                      </div>
                      <div class="pack-reveal-face pack-reveal-front card-type-${card.type} rarity-${rarity.id}">
                        <div class="pack-card-burst-fx" aria-hidden="true">${sparksHtml}</div>
                        <div class="card-pack-head">
                          <span class="card-cost-orb">${card.cost}⚡</span>
                          <span class="rarity-badge rarity-${rarity.id}">${rarity.label}</span>
                          <span class="card-pack-owned">${owned === 0 ? '¡NUEVA!' : `TIENES: ${owned}`}</span>
                        </div>
                        <div class="card-pack-art">
                          ${card.art ? `<img src="${card.art}" alt="${card.name}">` : iconImgHtml(card.icon)}
                        </div>
                        <div class="card-pack-name">${card.name.toUpperCase()}</div>
                        <div class="card-pack-desc">${card.description}</div>
                      </div>
                    </div>
                  </button>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="card-pack-footer" id="card-pack-footer">
          <button id="pack-reveal-all-btn" class="retro-btn primary" type="button">REVELAR TODAS [ESPACIO]</button>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-reveal-idx]').forEach((btn) => {
      btn.addEventListener('click', () => revealSlot(Number(btn.dataset.revealIdx)));
    });
    container.querySelector('#pack-reveal-all-btn')?.addEventListener('click', revealRemainingCascade);
  };

  const sparksBurstHtml = Array.from({ length: 18 }, (_, i) => {
    const angle = Math.round((360 / 18) * i);
    const dist = 95 + (i % 3) * 32;
    return `<i class="pack-spark" style="--spark-angle:${angle}deg;--spark-dist:${dist}px;--spark-delay:${(i % 5) * 30}ms;"></i>`;
  }).join('');

  container.innerHTML = `
    <div class="modal-card card-pack-modal card-pack-stage phase-sealed">
      <div class="modal-title">${title}</div>
      ${rewardLine ? `<div class="card-pack-reward-line">${rewardLine}</div>` : ''}
      <div class="card-pack-subtitle">${subtitle} · Arrastra o usa W/A/S/D para girar el sobre 3D</div>

      <div class="pack-3d-viewport">
        <div class="pack-burst-fx" aria-hidden="true">
          <div class="pack-tear-beam"></div>
          <div class="pack-burst-flash"></div>
          <div class="pack-burst-ring ring-a"></div>
          <div class="pack-burst-ring ring-b"></div>
          ${sparksBurstHtml}
        </div>

        <div class="pack-3d-scene" id="pack-3d-scene" title="Arrastra o mueve el cursor para girar el sobre 3D">
          <div class="pack-3d-rig tier-${packTier}" id="pack-3d-rig">
            <div class="pack-3d-face pack-3d-front tier-${packTier}">
              <div class="pack-3d-seal-top">
                <span class="pack-seal-line"></span>
                <span>SELLO DE EL ÚLTIMO RESCOLDO</span>
                <span class="pack-seal-line"></span>
              </div>
              <div class="pack-3d-body">
                <img class="pack-3d-emblem" src="assets/logo-emblem.jpg" alt="Emblema de Dark Adre" draggable="false">
                <div class="pack-3d-title">${title}</div>
                <div class="pack-3d-sub">3 CARTAS ALEATORIAS</div>
              </div>
              <div class="pack-3d-sheen" aria-hidden="true"></div>
            </div>

            <div class="pack-3d-face pack-3d-back tier-${packTier}">
              <div class="pack-3d-back-frame">
                <img class="pack-3d-emblem" src="assets/logo-emblem.jpg" alt="" draggable="false">
                <div class="pack-3d-title">DARK ADRE</div>
                <div class="pack-3d-sub">EL ÚLTIMO RESCOLDO · SOBRE SELLADO</div>
              </div>
              <div class="pack-3d-sheen" aria-hidden="true"></div>
            </div>

            <div class="pack-3d-side pack-3d-side-left tier-${packTier}" aria-hidden="true"></div>
            <div class="pack-3d-side pack-3d-side-right tier-${packTier}" aria-hidden="true"></div>
            <div class="pack-3d-side pack-3d-side-top tier-${packTier}" aria-hidden="true"></div>
            <div class="pack-3d-side pack-3d-side-bot tier-${packTier}" aria-hidden="true"></div>
          </div>
        </div>
        <div class="pack-3d-floor-shadow tier-${packTier}" aria-hidden="true"></div>
      </div>

      <div class="card-pack-footer" id="card-pack-footer">
        <button id="pack-open-btn" class="retro-btn primary" type="button">ABRIR SOBRE [ENTER]</button>
        <button id="pack-reset-btn" class="retro-btn" type="button">CENTRAR [R]</button>
      </div>
    </div>
  `;

  container.classList.remove('hidden');

  const sceneEl = container.querySelector('#pack-3d-scene');
  const rigEl = container.querySelector('#pack-3d-rig');
  pack3d = sceneEl && rigEl ? attachPack3DController(sceneEl, rigEl) : null;

  container.querySelector('#pack-open-btn')?.addEventListener('click', beginTearPhase);
  container.querySelector('#pack-reset-btn')?.addEventListener('click', () => {
    handlers.onPlaySfx?.('ui_click');
    pack3d?.reset();
  });
  sceneEl?.addEventListener('dblclick', beginTearPhase);

  return {
    getPhase: () => phase,
    tiltBy: (dx, dy) => {
      if (phase === 'sealed') pack3d?.nudge(dx, dy);
    },
    resetTilt: () => {
      if (phase === 'sealed') pack3d?.reset();
    },
    revealIndex: (idx) => revealSlot(idx),
    triggerPrimary: () => {
      if (phase === 'sealed') beginTearPhase();
      else if (phase === 'reveal') {
        if (revealedSet.size < cards.length) revealRemainingCascade();
        else finishCollect();
      }
    },
    destroy: () => {
      clearAllTimers();
      pack3d?.destroy();
      pack3d = null;
    },
  };
}
