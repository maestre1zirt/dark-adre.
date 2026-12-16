import { APP_EDITION_LABEL } from '../data/version.js';

export const TITLE_MENU_ITEMS = ['load_game', 'new_game', 'options', 'help'];

export function moveMenuSelection(items, currentIndex, delta, disabledIds = []) {
  const disabledSet = new Set(disabledIds);
  const len = items.length;
  if (len === 0) return 0;

  for (let step = 1; step <= len; step += 1) {
    const nextIdx = (((currentIndex + delta * step) % len) + len) % len;
    if (!disabledSet.has(items[nextIdx])) {
      return nextIdx;
    }
  }
  return currentIndex;
}

export function renderTitleScreen(container, { savedCount, selectedIndex, audioState }, handlers) {
  const hasSaves = savedCount > 0;
  const loadSub = hasSaves
    ? `${savedCount}/3 ranuras guardadas disponibles`
    : 'Sin partidas guardadas';

  const entries = [
    {
      id: 'load_game',
      label: 'CARGAR PARTIDA',
      sub: loadSub,
      disabled: !hasSaves,
    },
    {
      id: 'new_game',
      label: 'NUEVA PARTIDA',
      sub: 'Empezar desde cero (Nv.1 · 0 Conocimiento)',
      disabled: false,
    },
    {
      id: 'options',
      label: 'OPCIONES',
      sub: `Audio ${audioState?.muted ? 'Silenciado' : 'Activo'} · ${audioState?.musicMode === 'fm' ? 'FM PC-98' : 'Pistas MP3'} · CRT`,
      disabled: false,
    },
    {
      id: 'help',
      label: 'CONTROLES Y AYUDA',
      sub: 'Teclas rápidas, guardado con Varek y combate',
      disabled: false,
    },
  ];

  container.style.backgroundImage = "url('assets/title-bg.jpg')";
  container.innerHTML = `
    <div class="title-layout">
      <div class="title-main">
        <header class="title-header">
          <div class="title-brand-row">
            <img class="title-emblem" src="assets/logo-emblem.jpg" alt="Emblema de Dark Adre">
            <div>
              <div class="title-version">${APP_EDITION_LABEL}</div>
              <h1 class="title-logo">DARK ADRE</h1>
            </div>
          </div>
          <p class="title-tagline">Crónicas del Valle de Ceniza — Deckbuilder Táctico de Mundo Abierto</p>
        </header>

        <nav class="title-menu" aria-label="Opciones del menú principal">
          ${entries
            .map((entry, idx) => {
              const isSelected = idx === selectedIndex && !entry.disabled;
              return `
                <button
                  type="button"
                  class="title-menu-btn ${isSelected ? 'selected' : ''}"
                  data-menu-id="${entry.id}"
                  data-menu-index="${idx}"
                  ${entry.disabled ? 'disabled' : ''}
                >
                  <span class="title-cursor">${isSelected ? '▶' : '&nbsp;'}</span>
                  <span class="title-btn-text">
                    <span class="title-btn-label">${entry.label}</span>
                    <span class="title-btn-sub">${entry.sub}</span>
                  </span>
                </button>
              `;
            })
            .join('')}
        </nav>
      </div>

      <footer class="title-footer">
        <span>[↑/↓] Mover · [Enter] Aceptar · [M] Audio · [C] CRT</span>
        <span class="title-meta-badge">RANURAS GUARDADAS: ${savedCount}/3</span>
      </footer>
    </div>
  `;

  container.querySelectorAll('.title-menu-btn').forEach((btn) => {
    const idx = Number(btn.dataset.menuIndex);
    const id = btn.dataset.menuId;
    btn.addEventListener('mouseenter', () => {
      if (btn.disabled) return;
      handlers.onHoverIndex(idx);
    });
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      handlers.onActivate(id);
    });
  });
}
