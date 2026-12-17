import { getCardData, getCardRarityInfo } from '../data/cards.js';
import { getItemData } from '../data/items.js';
import { BACKPACK_SIZE, MAX_DECK_SIZE, QUICK_POTION_SLOTS, countBackpackItems } from '../engine/state.js';
import { buildComparisonHtml } from './inventoryModalView.js';
import { iconImgHtml } from './sprites.js';

export function renderShopModal(overlay, state, handlers) {
  const usedBag = countBackpackItems(state.backpack);
  const bagFull = usedBag >= BACKPACK_SIZE;
  const usedPotions = Array.isArray(state.potions) ? state.potions.filter(Boolean).length : 0;
  const potionsFull = usedPotions >= QUICK_POTION_SLOTS;
  const activeTab = state.activeTab === 'gear' ? 'gear' : 'cards';
  const gold = state.gold ?? 0;
  const deckSize = state.deckSize ?? 12;
  const cardCollection = state.cardCollection || {};

  const cardsHtml = `
    <div class="shop-scroll-area">
      <div class="shop-section-title">SOBRES DE CARTAS (TE QUEDAS LAS 3 CARTAS)</div>
      <div class="shop-packs-grid">
        ${(state.cardPacks || [])
          .map((pack) => {
            const canAfford = gold >= pack.price;
            return `
              <div class="shop-item-card shop-pack-card">
                <div class="shop-item-info">
                  <div class="shop-item-name">${pack.name}</div>
                  <div class="shop-item-meta">${pack.tag}</div>
                  <div class="shop-item-desc">${pack.desc}</div>
                </div>
                <button
                  class="retro-btn ${canAfford ? 'primary' : ''} shop-item-buy"
                  data-shop-pack="${pack.id}"
                  type="button"
                  ${canAfford ? '' : 'disabled'}
                >
                  ABRIR SOBRE (${pack.price} ORO)
                </button>
              </div>
            `;
          })
          .join('')}
      </div>

      <div class="shop-section-title" style="margin-top:8px;">CARTAS SUELTAS (SE AÑADEN A COLECCIÓN Y MAZO)</div>
      <div class="shop-singles-grid">
        ${(state.cardSingles || [])
          .map((entry) => {
            const card = getCardData(entry.cardId);
            if (!card) return '';
            const rarity = getCardRarityInfo(card.rarity);
            const owned = Math.max(0, Number(cardCollection[card.id]) || 0);
            const atLimit = owned >= 9;
            const canAfford = gold >= entry.price;
            const disabled = atLimit || !canAfford;
            const btnLabel = atLimit ? 'LÍMITE (9)' : `COMPRAR (${entry.price} ORO)`;
            return `
              <div class="shop-item-card shop-single-card">
                <div class="shop-item-main">
                  <img class="shop-card-thumb" src="${card.art}" alt="${card.name}">
                  <div class="shop-item-info">
                    <div class="shop-item-name">${card.name} · ${card.cost}⚡</div>
                    <div class="shop-item-meta">${card.typeLabel} · <span class="rarity-text-${rarity.id}">${rarity.label}</span> · TIENES: ${owned}</div>
                    <div class="shop-item-desc">${card.description || card.desc || ''}</div>
                  </div>
                </div>
                <button
                  class="retro-btn ${!disabled ? 'primary' : ''} shop-item-buy"
                  data-shop-single="${card.id}"
                  data-shop-price="${entry.price}"
                  type="button"
                  ${disabled ? 'disabled' : ''}
                >
                  ${btnLabel}
                </button>
              </div>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  const gearHtml = `
    <div class="shop-grid">
      ${(state.stock || [])
        .map((entry) => {
          const item = getItemData(entry.itemId);
          if (!item) return '';
          const hasRoom = item.type === 'potion' ? !potionsFull || !bagFull : !bagFull;
          const canAfford = gold >= entry.price;
          const disabled = !hasRoom || !canAfford;
          const btnLabel = !hasRoom ? 'SIN ESPACIO' : `COMPRAR (${entry.price} ORO)`;
          return `
            <div class="shop-item-card">
              <div class="shop-item-main">
                <div class="inv-slot modal-slot filled rarity-${item.rarityKey}" style="cursor:default;flex-shrink:0;">
                  ${iconImgHtml(item.icon, 'pixel-icon-lg', item.name)}
                </div>
                <div class="shop-item-info">
                  <div class="shop-item-name rarity-text-${item.rarityKey}">${item.name}</div>
                  <div class="shop-item-meta">${entry.category.toUpperCase()} · ${item.rarityLabel}</div>
                  <div class="shop-item-desc">${item.description}</div>
                  ${buildComparisonHtml(entry.itemId, state.equipment, { compact: true })}
                </div>
              </div>
              <button
                class="retro-btn ${canAfford && hasRoom ? 'primary' : ''} shop-item-buy"
                data-shop-buy="${entry.itemId}"
                data-shop-price="${entry.price}"
                type="button"
                ${disabled ? 'disabled' : ''}
              >
                ${btnLabel}
              </button>
            </div>
          `;
        })
        .join('')}
    </div>
  `;

  overlay.innerHTML = `
    <div class="modal-card shop-modal">
      <div class="inv-modal-header">
        <div>
          <div class="modal-title" style="margin-bottom:2px;text-align:left;">TIENDA DE VAREK — EL ÚLTIMO RESCOLDO</div>
          <div class="inv-modal-sub">${(state.heroName || 'HÉROE').toUpperCase()} · ORO: ${gold} · MAZO: ${deckSize}/${MAX_DECK_SIZE} · MOCHILA: ${usedBag}/${BACKPACK_SIZE}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button id="shop-open-deck-btn" class="retro-btn" type="button">MI MAZO [I]</button>
          <button id="shop-open-inv-btn" class="retro-btn" type="button">BOLSA / FORJAR</button>
          <button id="shop-close-btn" class="retro-btn primary" type="button">CERRAR</button>
        </div>
      </div>

      <div class="shop-tabs">
        <button class="retro-btn ${activeTab === 'cards' ? 'primary' : ''}" data-shop-tab="cards" type="button">CARTAS Y SOBRES</button>
        <button class="retro-btn ${activeTab === 'gear' ? 'primary' : ''}" data-shop-tab="gear" type="button">EQUIPO Y POCIONES</button>
      </div>

      ${activeTab === 'cards' ? cardsHtml : gearHtml}

      ${state.statusMsg ? `<div class="inv-modal-status" style="margin-top:8px;">${state.statusMsg}</div>` : ''}
    </div>
  `;

  overlay.classList.remove('hidden');

  overlay.querySelector('#shop-close-btn')?.addEventListener('click', () => {
    handlers.onClose();
  });

  overlay.querySelector('#shop-open-deck-btn')?.addEventListener('click', () => {
    handlers.onOpenDeckBuilder?.();
  });

  overlay.querySelector('#shop-open-inv-btn')?.addEventListener('click', () => {
    handlers.onOpenInventory();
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

  overlay.querySelectorAll('[data-shop-single]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onBuyCardSingle?.(btn.dataset.shopSingle, Number(btn.dataset.shopPrice));
    });
  });

  overlay.querySelectorAll('[data-shop-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onBuy(btn.dataset.shopBuy, Number(btn.dataset.shopPrice));
    });
  });
}
