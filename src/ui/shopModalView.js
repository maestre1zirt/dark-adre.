import { getCardData, getCardRarityInfo } from '../data/cards.js';
import { MAX_DECK_SIZE } from '../engine/state.js';

function formatPackGuarantee(tag = '') {
  return String(tag || '')
    .replace(/^3\s*CARTAS\s*·\s*/i, '')
    .trim();
}

export function renderShopModal(overlay, state, handlers = {}) {
  const activeTab = state.activeTab === 'singles' ? 'singles' : 'packs';
  const gold = state.gold ?? 0;
  const deckSize = state.deckSize ?? 12;
  const cardCollection = state.cardCollection || {};
  const cardPacks = state.cardPacks || [];
  const cardSingles = state.cardSingles || [];

  const defaultHint =
    activeTab === 'packs'
      ? 'Cada sobre entrega 3 cartas · Te quedas las 3'
      : 'Pulsa una ilustración o [3D] para inspeccionar';

  const packsHtml = `
    <div class="shop-packs-showcase">
      ${cardPacks
        .map((pack) => {
          const tier = pack.tier || 'bronze';
          const canAfford = gold >= pack.price;
          const guarantee = formatPackGuarantee(pack.tag) || '3 CARTAS';
          return `
            <article class="shop-pack-showcase-card tier-${tier} ${canAfford ? 'can-afford' : 'is-locked'}">
              <div
                class="shop-pack-foil tier-${tier}"
                ${canAfford ? `data-shop-foil-trigger="${pack.id}" title="Abrir ${pack.name}"` : ''}
              >
                <div class="shop-pack-crimp-top">
                  <span class="shop-pack-seal-line"></span>
                  <span>DARK ADRE · 3 CARTAS</span>
                  <span class="shop-pack-seal-line"></span>
                </div>
                <div class="shop-pack-foil-body">
                  <img class="shop-pack-emblem" src="assets/logo-emblem.jpg" alt="${pack.name}">
                  <div class="shop-pack-title">${pack.name}</div>
                  <div class="shop-pack-guarantee tier-${tier}">${guarantee}</div>
                </div>
                <div class="shop-pack-sheen" aria-hidden="true"></div>
                <div class="shop-pack-crimp-bot"></div>
              </div>
              <div class="shop-pack-desc">${pack.desc}</div>
              <button
                class="retro-btn ${canAfford ? 'primary' : ''} shop-pack-buy-btn"
                data-shop-pack="${pack.id}"
                type="button"
                ${canAfford ? '' : 'disabled'}
              >
                ABRIR · ${pack.price} ORO
              </button>
            </article>
          `;
        })
        .join('')}
    </div>
  `;

  const singlesHtml = `
    <div class="shop-singles-scroll">
      <div class="shop-singles-gallery">
        ${cardSingles
          .map((entry) => {
            const card = getCardData(entry.cardId);
            if (!card) return '';
            const rarity = getCardRarityInfo(card.rarity);
            const owned = Math.max(0, Number(cardCollection[card.id]) || 0);
            const atLimit = owned >= 9;
            const canAfford = gold >= entry.price;
            const disabled = atLimit || !canAfford;
            const btnLabel = atLimit ? 'LÍMITE (9)' : `COMPRAR · ${entry.price} ORO`;
            return `
              <article class="shop-single-tile type-${card.type} rarity-border-${rarity.id}">
                <div class="shop-single-top">
                  <span class="deck-card-cost">${card.cost}⚡</span>
                  <span class="deck-card-type">${card.typeLabel}</span>
                  <span class="rarity-badge rarity-${rarity.id}">${rarity.label}</span>
                  <span class="shop-single-owned" title="Copias en tu colección">×${owned}</span>
                  <button
                    class="retro-btn deck-3d-btn"
                    data-shop-inspect="${card.id}"
                    type="button"
                    title="Inspeccionar en 3D"
                  >3D</button>
                </div>

                <button
                  class="shop-single-art"
                  data-shop-inspect="${card.id}"
                  type="button"
                  title="Ver ${card.name} en 3D"
                >
                  <img src="${card.art}" alt="${card.name}">
                </button>

                <div class="shop-single-name">${card.name}</div>
                <div class="shop-single-desc">${card.description || card.desc || ''}</div>

                <button
                  class="retro-btn ${!disabled ? 'primary' : ''} shop-single-buy-btn"
                  data-shop-single="${card.id}"
                  data-shop-price="${entry.price}"
                  type="button"
                  ${disabled ? 'disabled' : ''}
                >
                  ${btnLabel}
                </button>
              </article>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  overlay.innerHTML = `
    <div class="modal-card shop-modal">
      <div class="shop-modal-head">
        <div class="shop-head-left">
          <div class="modal-title" style="margin:0;text-align:left;">TIENDA DE CARTAS</div>
          <div class="shop-head-pills">
            <span class="shop-gold-pill">ORO: ${gold}</span>
            <span class="shop-deck-pill">MAZO: ${deckSize}/${MAX_DECK_SIZE}</span>
          </div>
        </div>
        <div class="shop-head-actions">
          <button id="shop-open-deck-btn" class="retro-btn" type="button">MI MAZO [I]</button>
          <button id="shop-close-btn" class="retro-btn primary" type="button">CERRAR [ESC]</button>
        </div>
      </div>

      <div class="shop-toolbar">
        <div class="shop-tabs" role="tablist" aria-label="Secciones de la tienda">
          <button
            class="retro-btn ${activeTab === 'packs' ? 'primary' : ''}"
            data-shop-tab="packs"
            type="button"
          >SOBRES (${cardPacks.length})</button>
          <button
            class="retro-btn ${activeTab === 'singles' ? 'primary' : ''}"
            data-shop-tab="singles"
            type="button"
          >CARTAS SUELTAS (${cardSingles.length})</button>
        </div>
        <div class="${state.statusMsg ? 'shop-status-inline' : 'shop-hint-inline'}">
          ${state.statusMsg || defaultHint}
        </div>
      </div>

      ${activeTab === 'packs' ? packsHtml : singlesHtml}
    </div>
  `;

  overlay.classList.remove('hidden');

  overlay.querySelector('#shop-close-btn')?.addEventListener('click', () => {
    handlers.onClose?.();
  });

  overlay.querySelector('#shop-open-deck-btn')?.addEventListener('click', () => {
    handlers.onOpenDeckBuilder?.();
  });

  overlay.querySelectorAll('[data-shop-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onSwitchTab?.(btn.dataset.shopTab);
    });
  });

  overlay.querySelectorAll('[data-shop-pack]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onBuyCardPack?.(btn.dataset.shopPack);
    });
  });

  overlay.querySelectorAll('[data-shop-foil-trigger]').forEach((el) => {
    el.addEventListener('click', () => {
      handlers.onBuyCardPack?.(el.dataset.shopFoilTrigger);
    });
  });

  overlay.querySelectorAll('[data-shop-single]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onBuyCardSingle?.(btn.dataset.shopSingle, Number(btn.dataset.shopPrice));
    });
  });

  overlay.querySelectorAll('[data-shop-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onInspectCard?.(btn.dataset.shopInspect);
    });
  });
}
