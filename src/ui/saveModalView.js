import { getSlotSummary } from '../engine/saveSlots.js';

export function renderSaveSlotsModal(overlay, { mode, slots, activeSlotIndex }, handlers) {
  const isSave = mode === 'save';
  const title = isSave ? 'GUARDAR PARTIDA — VAREK' : 'CARGAR PARTIDA';
  const subtitle = isSave
    ? 'Elige una de las 3 ranuras en el libro de El Último Rescoldo.'
    : 'Selecciona la ranura que deseas cargar en la Taberna.';

  overlay.innerHTML = `
    <div class="modal-card slots-modal">
      <div class="modal-title">${title}</div>
      <p class="slots-subtitle">${subtitle}</p>
      <div class="slots-list">
        ${slots
          .map((entry, idx) => {
            const summary = getSlotSummary(entry);
            const isActive = idx === activeSlotIndex;
            if (!summary) {
              return `
                <div class="slot-card empty">
                  <div class="slot-index">RANURA ${idx + 1}</div>
                  <div class="slot-empty-text">— Ranura vacía —</div>
                  <div class="slot-actions">
                    ${
                      isSave
                        ? `<button class="retro-btn primary" data-slot-select="${idx}" type="button">GUARDAR AQUÍ</button>`
                        : `<span class="muted-text" style="font-size:17px;">VACÍA</span>`
                    }
                  </div>
                </div>
              `;
            }

            return `
              <div class="slot-card ${isActive ? 'active-slot' : ''}">
                <div class="slot-index">RANURA ${idx + 1}${isActive ? ' · ACTIVA' : ''}</div>
                <div class="slot-main">
                  <img class="slot-portrait" src="${summary.portrait}" alt="${summary.heroName}">
                  <div class="slot-details">
                    <div class="slot-name">${summary.heroName} · ${summary.classTitle} Nv.${summary.level}</div>
                    <div class="slot-meta">Conoc.: ${summary.knowledge} · Vict.: ${summary.victories} · Oro: ${summary.gold} · Áreas: ${summary.unlockedAreasCount || 1}/3${summary.exploredPct ? ` · Mapa: ${summary.exploredPct}%` : ''} · ${summary.savedAtLabel}</div>
                  </div>
                </div>
                <div class="slot-actions">
                  <button
                    class="retro-btn ${isSave ? '' : 'primary'}"
                    data-slot-select="${idx}"
                    type="button"
                  >
                    ${isSave ? 'SOBRESCRIBIR' : 'CARGAR'}
                  </button>
                  <button class="retro-btn danger" data-slot-delete="${idx}" type="button">
                    BORRAR
                  </button>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
      <div class="modal-btn-row">
        <button id="slots-close-btn" class="retro-btn" type="button">CERRAR</button>
      </div>
    </div>
  `;

  overlay.classList.remove('hidden');

  overlay.querySelectorAll('[data-slot-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onSelectSlot(Number(btn.dataset.slotSelect));
    });
  });

  overlay.querySelectorAll('[data-slot-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onDeleteSlot(Number(btn.dataset.slotDelete));
    });
  });

  overlay.querySelector('#slots-close-btn')?.addEventListener('click', () => {
    handlers.onClose();
  });
}

export function renderConfirmSlotActionModal(
  overlay,
  { title, message, confirmLabel, danger = false },
  handlers
) {
  overlay.innerHTML = `
    <div class="modal-card">
      <div class="modal-title">${title}</div>
      <div class="modal-body">${message}</div>
      <div class="modal-btn-row">
        <button id="slot-confirm-cancel" class="retro-btn" type="button">CANCELAR</button>
        <button id="slot-confirm-ok" class="retro-btn ${danger ? 'danger' : 'primary'}" type="button">${confirmLabel}</button>
      </div>
    </div>
  `;
  overlay.classList.remove('hidden');

  overlay.querySelector('#slot-confirm-cancel')?.addEventListener('click', () => {
    handlers.onCancel();
  });
  overlay.querySelector('#slot-confirm-ok')?.addEventListener('click', () => {
    handlers.onConfirm();
  });
}
