export const TITLE_MENU_ITEMS = ['continue', 'new_game', 'options', 'help'];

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

export function renderTitleScreen(container, { savedRunSummary, selectedIndex, meta, audioState }, handlers) {
  const hasSave = Boolean(savedRunSummary);
  const continueSub = hasSave
    ? `${savedRunSummary.heroName} (${savedRunSummary.classTitle} Nv.${savedRunSummary.level}) · Día ${savedRunSummary.day}/${savedRunSummary.maxDays} · ${savedRunSummary.hourFormatted} · ${savedRunSummary.hp}/${savedRunSummary.maxHp} HP`
    : 'Sin expedición guardada';

  const entries = [
    {
      id: 'continue',
      label: 'CONTINUAR',
      sub: continueSub,
      disabled: !hasSave,
    },
    {
      id: 'new_game',
      label: 'NUEVA PARTIDA',
      sub: 'Ir a la Taberna y preparar expedición',
      disabled: false,
    },
    {
      id: 'options',
      label: 'OPCIONES',
      sub: `Audio ${audioState?.muted ? 'Silenciado' : 'Activo'} · Filtro CRT`,
      disabled: false,
    },
    {
      id: 'help',
      label: 'CONTROLES Y AYUDA',
      sub: 'Teclas rápidas, ciclo día/noche y combate',
      disabled: false,
    },
  ];

  container.style.backgroundImage = "url('assets/title-bg.jpg')";
  container.innerHTML = `
    <div class="title-layout">
      <div class="title-main">
        <header class="title-header">
          <div class="title-version">EDICIÓN PC-98 · v0.1.3</div>
          <h1 class="title-logo">DARK ADRE</h1>
          <p class="title-tagline">Crónicas del Valle de Ceniza — Roguelite Táctico por Turnos</p>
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
        <span class="title-meta-badge">CONOCIMIENTO: ${meta.knowledge} · VICTORIAS: ${meta.victories}</span>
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
