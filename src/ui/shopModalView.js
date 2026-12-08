import { getItemData } from '../data/items.js';
import { BACKPACK_SIZE, QUICK_POTION_SLOTS, countBackpackItems } from '../engine/state.js';
import { buildComparisonHtml } from './inventoryModalView.js';
import { iconImgHtml } from './sprites.js';

export function renderShopModal(overlay, state, handlers) {
  const usedBag = countBackpackItems(state.backpack);
  const bagFull = usedBag >= BACKPACK_SIZE;
  const usedPotions = Array.isArray(state.potions) ? state.potions.filter(Boolean).length : 0;
  const potionsFull = usedPotions >= QUICK_POTION_SLOTS;

  overlay.innerHTML = `
    <div class="modal-card shop-modal">
      <div class="inv-modal-header">
        <div>
          <div class="modal-title" style="margin-bottom:2px;text-align:left;">TIENDA DE VAREK — EL ÚLTIMO RESCOLDO</div>
          <div class="inv-modal-sub">${(state.heroName || 'HÉROE').toUpperCase()} · ORO: ${state.gold ?? 0} · MOCHILA: ${usedBag}/${BACKPACK_SIZE} · POCIONES: ${usedPotions}/${QUICK_POTION_SLOTS}</div>
        </div>
        <div style="display:flex;gap:6px;">
          <button id="shop-open-inv-btn" class="retro-btn" type="button">VENDER / FORJAR [I]</button>
          <button id="shop-close-btn" class="retro-btn primary" type="button">CERRAR</button>
        </div>
      </div>

      <div class="shop-grid">
        ${(state.stock || [])
          .map((entry) => {
            const item = getItemData(entry.itemId);
            if (!item) return '';
            const hasRoom = item.type === 'potion' ? !potionsFull || !bagFull : !bagFull;
            const canAfford = (state.gold ?? 0) >= entry.price;
            const disabled = !hasRoom || !canAfford;
            const btnLabel = !hasRoom
              ? 'SIN ESPACIO'
              : `COMPRAR (${entry.price} ORO)`;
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

      ${state.statusMsg ? `<div class="inv-modal-status" style="margin-top:8px;">${state.statusMsg}</div>` : ''}
    </div>
  `;

  overlay.classList.remove('hidden');

  overlay.querySelector('#shop-close-btn')?.addEventListener('click', () => {
    handlers.onClose();
  });

  overlay.querySelector('#shop-open-inv-btn')?.addEventListener('click', () => {
    handlers.onOpenInventory();
  });

  overlay.querySelectorAll('[data-shop-buy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onBuy(btn.dataset.shopBuy, Number(btn.dataset.shopPrice));
    });
  });
}
