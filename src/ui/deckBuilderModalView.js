import { getCardCatalogIds, getCardData, getCardRarityInfo } from '../data/cards.js';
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
  const sortByCostThenCatalog = (a, b) => {
    const costDiff = (a.card.cost ?? 0) - (b.card.cost ?? 0);
    if (costDiff !== 0) return costDiff;
    return catalogOrder.indexOf(a.card.id) - catalogOrder.indexOf(b.card.id);
  };

  const activeEntries = catalogOrder
    .filter((id) => (deckCounts[id] || 0) > 0)
    .map((id) => ({ card: getCardData(id), count: deckCounts[id] }))
    .sort(sortByCostThenCatalog);

  const ownedEntries = catalogOrder
    .filter((id) => (collection[id] || 0) > 0)
    .map((id) => ({
      card: getCardData(id),
      owned: collection[id] || 0,
      inDeck: deckCounts[id] || 0,
    }))
    .filter(({ card }) => filter === 'all' || card.type === filter)
    .sort(sortByCostThenCatalog);

  const isFull = activeDeck.length >= MAX_DECK_SIZE;
  const missingCount = Math.max(0, MIN_DECK_SIZE - activeDeck.length);
  const canClose = missingCount === 0;
  const fillPct = Math.min(100, Math.round((activeDeck.length / MAX_DECK_SIZE) * 100));

  container.innerHTML = `
    <div class="modal-card deck-builder-modal">
      <div class="deck-modal-head">
        <div class="deck-head-left">
          <div class="modal-title" style="margin:0;text-align:left;">MI MAZO · ${heroName.toUpperCase()}</div>
          <div class="deck-summary-chips">
            <span class="deck-count-pill ${canClose ? '' : 'is-invalid'}">${activeDeck.length} / ${MAX_DECK_SIZE} CARTAS</span>
            <span class="deck-rule-note">${classTitle} · Mín. ${MIN_DECK_SIZE} al salir · Máx. ${MAX_CARD_COPIES}/carta</span>
            <span class="card-type-chip attack">ATQ ${typeCounts.attack}</span>
            <span class="card-type-chip defense">DEF ${typeCounts.defense}</span>
            <span class="card-type-chip tactic">TÁC ${typeCounts.tactic}</span>
            <span class="card-type-chip field">CAM ${typeCounts.field}</span>
          </div>
        </div>
        <div class="deck-head-actions">
          <button id="deck-clear-btn" class="retro-btn" type="button" ${activeDeck.length === 0 ? 'disabled' : ''}>VACIAR</button>
          <button id="deck-reset-btn" class="retro-btn" type="button">RESTAURAR</button>
          <button
            id="deck-close-btn"
            class="retro-btn ${canClose ? 'primary' : ''}"
            type="button"
            ${canClose ? '' : `disabled title="Necesitas al menos ${MIN_DECK_SIZE} cartas en el mazo para salir"`}
          >
            ${canClose ? 'CERRAR [ESC]' : `FALTAN ${missingCount} CARTAS`}
          </button>
        </div>
      </div>

      <div class="deck-toolbar">
        <div class="deck-filter-row" role="tablist" aria-label="Filtrar cartas por tipo">
          ${FILTER_TABS.map(
            (t) => `<button class="retro-btn deck-filter-btn ${filter === t.id ? 'primary' : ''}" data-deck-filter="${t.id}" type="button">${t.label}</button>`
          ).join('')}
        </div>
        ${statusMsg ? `<div class="deck-status-inline">${statusMsg}</div>` : ''}
      </div>

      <div class="deck-builder-grid">
        <section class="deck-gallery-col panel">
          <div class="deck-gallery-scroll">
            ${
              ownedEntries.length === 0
                ? '<div class="muted-text" style="padding:18px;">No tienes cartas en esta categoría.</div>'
                : `<div class="deck-cards-grid">
                    ${ownedEntries
                      .map(({ card, owned, inDeck }) => {
                        const rarityInfo = getCardRarityInfo(card.rarity);
                        const canAdd = !isFull && inDeck < owned && inDeck < MAX_CARD_COPIES;
                        const canRemove = inDeck > 0;
                        const addReason = isFull
                          ? `Mazo lleno (${MAX_DECK_SIZE} máx.)`
                          : inDeck >= MAX_CARD_COPIES
                            ? `Máximo ${MAX_CARD_COPIES} copias por mazo`
                            : inDeck >= owned
                              ? 'Todas tus copias ya están en el mazo'
                              : 'Añadir 1 copia al mazo';
                        const removeReason =
                          inDeck <= 0 ? 'No está en el mazo' : 'Quitar 1 copia del mazo';
                        return `
                          <article class="deck-card-tile type-${card.type} rarity-border-${rarityInfo.id} ${inDeck > 0 ? 'in-deck' : ''}">
                            <div class="deck-card-top">
                              <span class="deck-card-cost">${card.cost}⚡</span>
                              <span class="deck-card-type">${card.typeLabel}</span>
                              <span class="rarity-badge rarity-${rarityInfo.id}">${rarityInfo.label}</span>
                              <button class="retro-btn deck-3d-btn" data-deck-inspect="${card.id}" type="button" title="Inspeccionar en 3D">3D</button>
                            </div>

                            <button class="deck-card-art" data-deck-inspect="${card.id}" type="button" title="Ver ${card.name} en 3D">
                              ${card.art ? `<img src="${card.art}" alt="${card.name}">` : iconImgHtml(card.icon)}
                            </button>

                            <div class="deck-card-name">${card.name}</div>
                            <div class="deck-card-desc">${card.description}</div>

                            <div class="deck-card-stepper">
                              <button
                                class="retro-btn deck-step-btn"
                                data-deck-remove="${card.id}"
                                type="button"
                                ${canRemove ? '' : 'disabled'}
                                title="${removeReason}"
                              >−</button>
                              <div class="deck-stepper-count">
                                <strong>${inDeck} EN MAZO</strong>
                                <span>Tienes ${owned}</span>
                              </div>
                              <button
                                class="retro-btn primary deck-step-btn"
                                data-deck-add="${card.id}"
                                type="button"
                                ${canAdd ? '' : 'disabled'}
                                title="${addReason}"
                              >+</button>
                            </div>
                          </article>
                        `;
                      })
                      .join('')}
                  </div>`
            }
          </div>
        </section>

        <aside class="deck-sidebar-col panel">
          <div class="deck-sidebar-head">
            <span class="deck-col-title">TU BARAJA</span>
            <span class="deck-sidebar-count ${canClose ? '' : 'is-invalid'}">${activeDeck.length}/${MAX_DECK_SIZE}</span>
          </div>
          <div class="deck-cap-bar" aria-hidden="true">
            <div class="deck-cap-fill ${canClose ? '' : 'is-invalid'}" style="width:${fillPct}%"></div>
          </div>
          <div class="deck-sidebar-list">
            ${
              activeEntries.length === 0
                ? `<div class="muted-text" style="padding:10px;font-size:16px;">Mazo vacío. Elige al menos ${MIN_DECK_SIZE} cartas para poder salir.</div>`
                : activeEntries
                    .map(
                      ({ card, count }) => `
                        <div class="deck-list-item type-${card.type}">
                          <div class="deck-list-thumb">
                            ${card.art ? `<img src="${card.art}" alt="${card.name}">` : iconImgHtml(card.icon)}
                          </div>
                          <span class="deck-list-cost">${card.cost}⚡</span>
                          <span class="deck-list-name">${card.name}</span>
                          <span class="deck-list-qty">×${count}</span>
                          <button
                            class="retro-btn deck-list-rm"
                            data-deck-remove="${card.id}"
                            type="button"
                            title="Quitar 1 copia"
                          >−</button>
                        </div>
                      `
                    )
                    .join('')
            }
          </div>
          <div class="deck-sidebar-foot">
            ${
              canClose
                ? 'Pulsa una ilustración o [3D] para girar la carta.'
                : `Añade ${missingCount} carta(s) más para completar el mínimo (${MIN_DECK_SIZE}).`
            }
          </div>
        </aside>
      </div>
    </div>
  `;

  container.classList.remove('hidden');

  container.querySelector('#deck-close-btn')?.addEventListener('click', () => handlers.onClose?.());
  container.querySelector('#deck-clear-btn')?.addEventListener('click', () => handlers.onClearDeck?.());
  container.querySelector('#deck-reset-btn')?.addEventListener('click', () => handlers.onResetDeck?.());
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
