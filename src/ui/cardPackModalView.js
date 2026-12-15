import { getCardData } from '../data/cards.js';
import { MAX_DECK_SIZE } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

export function renderCardPackModal(container, state, handlers = {}) {
  const {
    title = 'SOBRE DE CARTAS',
    subtitle = 'Elige 1 carta para incorporarla a tu Colección y Mazo.',
    rewardLine = '',
    cardIds = [],
    ownedCounts = {},
    deckSize = 12,
    maxDeckSize = MAX_DECK_SIZE,
    skipGoldBonus = 8,
  } = state;

  const cards = cardIds.map((id) => getCardData(id)).filter(Boolean);

  container.innerHTML = `
    <div class="modal-card card-pack-modal">
      <div class="modal-title">${title}</div>
      ${rewardLine ? `<div class="card-pack-reward-line">${rewardLine}</div>` : ''}
      <div class="card-pack-subtitle">${subtitle} · Mazo: <strong>${deckSize}/${maxDeckSize}</strong></div>

      <div class="card-pack-grid">
        ${cards
          .map((card, idx) => {
            const owned = ownedCounts[card.id] || 0;
            return `
              <button
                type="button"
                class="retro-btn card-pack-option card-type-${card.type}"
                data-pack-card="${card.id}"
                data-pack-idx="${idx}"
              >
                <div class="card-pack-head">
                  <span class="card-cost-orb">${card.cost}⚡</span>
                  <span class="card-type-tag">${card.typeLabel}</span>
                  <span class="card-pack-owned">TIENES: ${owned}</span>
                </div>
                <div class="card-pack-art">
                  ${card.art ? `<img src="${card.art}" alt="${card.name}">` : iconImgHtml(card.icon)}
                </div>
                <div class="card-pack-name">${card.name.toUpperCase()}</div>
                <div class="card-pack-desc">${card.description}</div>
              </button>
            `;
          })
          .join('')}
      </div>

      <div class="card-pack-footer">
        <button id="card-pack-skip-btn" class="retro-btn" type="button">OMITIR (+${skipGoldBonus} ORO)</button>
      </div>
    </div>
  `;

  container.classList.remove('hidden');

  container.querySelectorAll('[data-pack-card]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onPickCard?.(btn.dataset.packCard));
  });

  container.querySelector('#card-pack-skip-btn')?.addEventListener('click', () => {
    handlers.onSkip?.(skipGoldBonus);
  });
}
