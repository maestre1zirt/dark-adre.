import { getCardCatalogIds, getCardData } from '../data/cards.js';
import { MAX_CARD_COPIES, MAX_DECK_SIZE, MIN_DECK_SIZE } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

const FILTER_TABS = [
  { id: 'all', label: 'TODAS' },
  { id: 'attack', label: 'ATAQUE' },
  { id: 'defense', label: 'DEFENSA' },
  { id: 'tactic', label: 'TÁCTICA' },
  { id: 'field', label: 'CAMPO' },
];

export function renderDeckBuilderModal(container, state, handlers = {}) {
  const {
    heroName = 'Aventurero',
    classTitle = 'Berserker',
    activeDeck = [],
    collection = {},
    filter = 'all',
    statusMsg = '',
    showLegacyBagBtn = true,
  } = state;

  const deckCounts = {};
  const typeCounts = { attack: 0, defense: 0, tactic: 0, field: 0 };
  for (const id of activeDeck) {
    const c = getCardData(id);
    if (!c) continue;
    deckCounts[id] = (deckCounts[id] || 0) + 1;
    if (typeCounts[c.type] !== undefined) typeCounts[c.type] += 1;
  }

  const catalogOrder = getCardCatalogIds();
  const activeEntries = catalogOrder
    .filter((id) => (deckCounts[id] || 0) > 0)
    .map((id) => ({ card: getCardData(id), count: deckCounts[id] }));

  const ownedEntries = catalogOrder
    .filter((id) => (collection[id] || 0) > 0)
    .map((id) => ({
      card: getCardData(id),
      owned: collection[id] || 0,
      inDeck: deckCounts[id] || 0,
    }))
    .filter(({ card }) => filter === 'all' || card.type === filter);

  const canRemoveAny = activeDeck.length > MIN_DECK_SIZE;
  const isFull = activeDeck.length >= MAX_DECK_SIZE;

  container.innerHTML = `
    <div class="modal-card deck-builder-modal">
      <div class="deck-modal-head">
        <div>
          <div class="modal-title" style="margin-bottom:2px;">GRIMORIO · MAZO DE ${heroName.toUpperCase()} (${classTitle.toUpperCase()})</div>
          <div class="deck-summary-chips">
            <span class="deck-count-pill">MAZO: <strong>${activeDeck.length}/${MAX_DECK_SIZE}</strong> (MÍN. ${MIN_DECK_SIZE})</span>
            <span class="card-type-chip attack">ATQ: ${typeCounts.attack}</span>
            <span class="card-type-chip defense">DEF: ${typeCounts.defense}</span>
            <span class="card-type-chip tactic">TÁC: ${typeCounts.tactic}</span>
            <span class="card-type-chip field">CAM: ${typeCounts.field}</span>
          </div>
        </div>
        <div class="deck-head-actions">
          ${showLegacyBagBtn ? '<button id="deck-open-bag-btn" class="retro-btn" type="button" title="Abrir Mochila de Equipo / Pociones">BOLSA</button>' : ''}
          <button id="deck-reset-btn" class="retro-btn" type="button">RESTAURAR BASE</button>
          <button id="deck-close-btn" class="retro-btn primary" type="button">CERRAR [ESC]</button>
        </div>
      </div>

      ${statusMsg ? `<div class="deck-status-msg">${statusMsg}</div>` : ''}

      <div class="deck-builder-grid">
        <section class="deck-col panel">
          <div class="deck-col-title">MAZO ACTIVO (${activeDeck.length}/${MAX_DECK_SIZE})</div>
          <div class="deck-scroll-list">
            ${
              activeEntries.length === 0
                ? '<div class="muted-text" style="padding:10px;">Sin cartas en el mazo.</div>'
                : activeEntries
                    .map(
                      ({ card, count }) => `
                        <div class="deck-row type-${card.type}">
                          <div class="deck-row-art">
                            ${card.art ? `<img src="${card.art}" alt="${card.name}">` : iconImgHtml(card.icon)}
                          </div>
                          <div class="deck-row-info">
                            <div class="deck-row-title">${card.cost}⚡ ${card.name} <span class="deck-qty-badge">×${count}</span></div>
                            <div class="deck-row-desc">${card.description}</div>
                          </div>
                          <div class="deck-row-btns">
                            <button class="retro-btn deck-mini-btn" data-deck-inspect="${card.id}" type="button" title="Ver carta 3D">3D</button>
                            <button class="retro-btn deck-mini-btn" data-deck-remove="${card.id}" type="button" ${canRemoveAny ? '' : 'disabled title="Mínimo 10 cartas en el mazo"'}>-1</button>
                          </div>
                        </div>
                      `
                    )
                    .join('')
            }
          </div>
        </section>

        <section class="deck-col panel">
          <div class="deck-col-head-row">
            <span class="deck-col-title">COLECCIÓN DE CARTAS</span>
            <div class="deck-filter-row">
              ${FILTER_TABS.map(
                (t) => `<button class="retro-btn deck-filter-btn ${filter === t.id ? 'primary' : ''}" data-deck-filter="${t.id}" type="button">${t.label}</button>`
              ).join('')}
            </div>
          </div>
          <div class="deck-scroll-list">
            ${
              ownedEntries.length === 0
                ? '<div class="muted-text" style="padding:10px;">No tienes cartas en esta categoría.</div>'
                : ownedEntries
                    .map(({ card, owned, inDeck }) => {
                      const canAdd = !isFull && inDeck < owned && inDeck < MAX_CARD_COPIES;
                      const lockReason = isFull
                        ? 'Mazo lleno (16 máx.)'
                        : inDeck >= MAX_CARD_COPIES
                          ? `Límite de ${MAX_CARD_COPIES} copias por mazo`
                          : inDeck >= owned
                            ? 'Sin copias libres en colección'
                            : 'Añadir al mazo';
                      return `
                        <div class="deck-row type-${card.type}">
                          <div class="deck-row-art">
                            ${card.art ? `<img src="${card.art}" alt="${card.name}">` : iconImgHtml(card.icon)}
                          </div>
                          <div class="deck-row-info">
                            <div class="deck-row-title">${card.cost}⚡ ${card.name} <span class="deck-own-badge">${inDeck}/${owned}</span></div>
                            <div class="deck-row-desc">${card.description}</div>
                          </div>
                          <div class="deck-row-btns">
                            <button class="retro-btn deck-mini-btn" data-deck-inspect="${card.id}" type="button" title="Ver carta 3D">3D</button>
                            <button class="retro-btn primary deck-mini-btn" data-deck-add="${card.id}" type="button" ${canAdd ? '' : 'disabled'} title="${lockReason}">+1</button>
                          </div>
                        </div>
                      `;
                    })
                    .join('')
            }
          </div>
        </section>
      </div>
    </div>
  `;

  container.classList.remove('hidden');

  container.querySelector('#deck-close-btn')?.addEventListener('click', () => handlers.onClose?.());
  container.querySelector('#deck-reset-btn')?.addEventListener('click', () => handlers.onResetDeck?.());
  container.querySelector('#deck-open-bag-btn')?.addEventListener('click', () => handlers.onOpenLegacyBag?.());
  container.querySelectorAll('[data-deck-filter]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onChangeFilter?.(btn.dataset.deckFilter));
  });
  container.querySelectorAll('[data-deck-remove]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onRemoveCard?.(btn.dataset.deckRemove));
  });
  container.querySelectorAll('[data-deck-add]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onAddCard?.(btn.dataset.deckAdd));
  });
  container.querySelectorAll('[data-deck-inspect]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onInspectCard?.(btn.dataset.deckInspect));
  });
}
