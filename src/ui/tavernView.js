import { WORLD_BIOME_ORDER, WORLD_BIOMES } from '../data/areas.js';
import { CLASSES, getClassVariant } from '../data/classes.js';
import {
  INNKEEPER_NAME,
  INNKEEPER_PORTRAIT,
  getInnkeeperIntroLines,
} from '../data/tavernLore.js';
import {
  BACKPACK_SIZE,
  computePlayerStats,
  countBackpackItems,
  getActiveDeck,
  getUpgradeCost,
} from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

export function renderTavern(
  container,
  meta,
  {
    selectedClassId,
    selectedGender,
    heroName,
    tavernMode = 'hub',
    introStep = 0,
    tavernNotice = '',
    inventory = null,
    unlockedWaystones = [],
    activeAreaId = 1,
  },
  audioState,
  handlers
) {
  const cls = CLASSES[selectedClassId] || CLASSES.berserker;
  const variant = getClassVariant(cls.id, selectedGender);
  const displayName = heroName?.trim() || variant.defaultName;
  const level = meta.classLevels[cls.id] || 1;
  const unspent = meta.unspentPoints?.[cls.id] || 0;
  const stats = computePlayerStats(cls.id, meta.statPoints?.[cls.id], inventory?.equipment || {});
  const upgradeCost = getUpgradeCost(level);
  const canUpgrade = meta.knowledge >= upgradeCost;
  const muted = Boolean(audioState?.muted);
  const deckSize = getActiveDeck(meta, cls.id).length;
  const gold = inventory?.gold ?? 15;
  const defeatedBosses = Array.isArray(meta.defeatedBosses) ? meta.defeatedBosses : [];

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";

  const topControlsHtml = `
    <div class="tavern-audio-controls">
      <button id="tavern-btn-audio" class="retro-btn" type="button">AUDIO${muted ? ' · OFF' : ''}</button>
      <button id="tavern-btn-menu" class="retro-btn" type="button">MENÚ</button>
    </div>
  `;

  if (tavernMode === 'intro') {
    const lines = getInnkeeperIntroLines({
      heroName: displayName,
      classTitle: variant.classTitle,
      gender: selectedGender,
    });
    const safeIdx = Math.max(0, Math.min(lines.length - 1, introStep || 0));
    const isLast = safeIdx === lines.length - 1;

    container.innerHTML = `
      <div class="tavern-layout">
        <div class="tavern-top">
          <div class="tavern-brand">
            <div class="tavern-title">EL ÚLTIMO RESCOLDO</div>
            <p class="tavern-subtitle">Taberna de duelos tácticos de cartas en Dark Adre.</p>
            ${topControlsHtml}
          </div>
        </div>

        <div class="innkeeper-stage">
          <div class="dialogue-portraits">
            <div class="dialogue-portrait-card speaker">
              <img src="${INNKEEPER_PORTRAIT}" alt="${INNKEEPER_NAME}">
              <span>${INNKEEPER_NAME}</span>
            </div>
            <div class="dialogue-portrait-card listener">
              <img src="${variant.portrait}" alt="${displayName}">
              <span>${displayName} · ${variant.classTitle}</span>
            </div>
          </div>

          <div class="dialogue-box panel">
            <div class="dialogue-head">
              <span class="dialogue-speaker">${INNKEEPER_NAME.toUpperCase()}</span>
              <span class="muted-text" style="font-size:16px;">${safeIdx + 1} / ${lines.length}</span>
            </div>
            <p class="dialogue-text">${lines[safeIdx]}</p>
            <div class="dialogue-actions">
              <button id="intro-skip-btn" class="retro-btn" type="button">SALTAR</button>
              <button id="intro-next-btn" class="retro-btn primary" type="button">
                ${isLast ? 'ENTRAR A LA TABERNA' : 'SIGUIENTE'}
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#tavern-btn-menu')?.addEventListener('click', () => handlers.onBackToTitle());
    container.querySelector('#tavern-btn-mute')?.addEventListener('click', () => handlers.onToggleMute());
    container.querySelector('#tavern-btn-audio')?.addEventListener('click', () => handlers.onToggleAudioPanel());
    container.querySelector('#intro-skip-btn')?.addEventListener('click', () => handlers.onSkipIntro());
    container.querySelector('#intro-next-btn')?.addEventListener('click', () => handlers.onNextIntro());
    return;
  }

  if (tavernMode === 'innkeeper_menu') {
    container.innerHTML = `
      <div class="tavern-layout">
        <div class="tavern-top">
          <div class="tavern-brand">
            <div class="tavern-title">EL ÚLTIMO RESCOLDO</div>
            <p class="tavern-subtitle">Libro de registro de duelistas de El Último Rescoldo.</p>
            ${topControlsHtml}
          </div>
        </div>

        <div class="innkeeper-stage">
          <div class="dialogue-portraits">
            <div class="dialogue-portrait-card speaker">
              <img src="${INNKEEPER_PORTRAIT}" alt="${INNKEEPER_NAME}">
              <span>${INNKEEPER_NAME}</span>
            </div>
            <div class="dialogue-portrait-card listener">
              <img src="${variant.portrait}" alt="${displayName}">
              <span>${displayName} · ${variant.classTitle} Nv.${level}</span>
            </div>
          </div>

          <div class="dialogue-box panel">
            <div class="dialogue-head">
              <span class="dialogue-speaker">${INNKEEPER_NAME.toUpperCase()}</span>
              <span class="muted-text" style="font-size:16px;">CONOCIMIENTO: ${meta.knowledge} · VICTORIAS: ${meta.victories}</span>
            </div>
            <p class="dialogue-text">«¿Quieres dejar constancia de tus duelos y tu mazo, ${displayName}? Elige una de mis tres ranuras para guardar tu progreso.»</p>
            <div class="innkeeper-menu-actions">
              <button id="inn-save-btn" class="retro-btn primary" type="button">GUARDAR PARTIDA (3 SLOTS)</button>
              <button id="inn-back-btn" class="retro-btn" type="button">VOLVER</button>
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelector('#tavern-btn-menu')?.addEventListener('click', () => handlers.onBackToTitle());
    container.querySelector('#tavern-btn-mute')?.addEventListener('click', () => handlers.onToggleMute());
    container.querySelector('#tavern-btn-audio')?.addEventListener('click', () => handlers.onToggleAudioPanel());
    container.querySelector('#inn-cards-btn')?.addEventListener('click', () => handlers.onOpenCardLobby?.());
    container.querySelector('#inn-shop-btn')?.addEventListener('click', () => handlers.onOpenShop());
    container.querySelector('#inn-save-btn')?.addEventListener('click', () => handlers.onOpenSaveModal());
    container.querySelector('#inn-lore-btn')?.addEventListener('click', () => handlers.onReplayIntro());
    container.querySelector('#inn-back-btn')?.addEventListener('click', () => handlers.onCloseInnkeeperMenu());
    return;
  }

  const heroAlertLabel = unspent > 0 ? ` (+${unspent})` : canUpgrade ? ' (↑)' : '';
  const embersHtml = Array.from({ length: 14 }, (_, i) => {
    const x = 32 + ((i * 19 + (i % 3) * 7) % 36);
    const delay = ((i * 0.43) % 4.5).toFixed(2);
    const dur = (3.4 + (i % 4) * 0.75).toFixed(2);
    const drift = ((i % 2 === 0 ? 1 : -1) * (8 + (i % 5) * 4)).toFixed(0);
    const size = 2 + (i % 3);
    return `<i class="tavern-ember" style="--x:${x}%;--delay:-${delay}s;--dur:${dur}s;--drift:${drift}px;--size:${size}px;"></i>`;
  }).join('');

  container.innerHTML = `
    <div class="tavern-layout tavern-minimal">
      <div class="tavern-atmosphere" aria-hidden="true">
        <div class="tavern-hearth-glow"></div>
        <div class="tavern-lantern-glow left"></div>
        <div class="tavern-lantern-glow right"></div>
        <div class="tavern-embers">${embersHtml}</div>
      </div>

      <div class="tavern-topbar-wrap">
        <header class="tavern-topbar">
          <div class="tavern-topbar-left">
            <div class="tavern-topbar-title">EL ÚLTIMO RESCOLDO</div>
            <div class="tavern-stat-pills">
              <span class="tavern-pill gold">${iconImgHtml('gold')}<span>${gold}</span></span>
              <span class="tavern-pill">CONOC. <strong>${meta.knowledge}</strong></span>
              <span class="tavern-pill">VICT. <strong>${meta.victories || 0}</strong></span>
            </div>
          </div>
          <div class="tavern-topbar-actions">
            <button id="tavern-btn-audio" class="retro-btn" type="button">AUDIO${muted ? ' · OFF' : ''}</button>
            <button id="tavern-btn-menu" class="retro-btn" type="button">MENÚ</button>
          </div>
        </header>
        ${tavernNotice ? `<div class="tavern-toast">${tavernNotice}</div>` : ''}
      </div>

      <div class="tavern-spacer" aria-hidden="true"></div>

      <section class="tavern-dock">
        <div class="tavern-hero-chip">
          <img class="tavern-hero-portrait" src="${variant.portrait}" alt="${displayName}">
          <div class="tavern-hero-meta">
            <div class="tavern-hero-name">${displayName.toUpperCase()}</div>
            <div class="tavern-hero-sub">${variant.classTitle} · Nv.${level}</div>
          </div>
        </div>

        <div class="tavern-dock-actions tavern-card-hub">
          <button id="btn-tavern-cards" class="retro-btn primary" type="button">MESA DE CARTAS</button>
          <button id="btn-tavern-backpack" class="retro-btn" type="button" title="Abrir Grimorio [I]">MI MAZO (${deckSize})</button>
          <button id="btn-tavern-shop" class="retro-btn" type="button">TIENDA</button>
          <button id="btn-tavern-hero" class="retro-btn ${unspent > 0 || canUpgrade ? 'has-alert' : ''}" type="button">HÉROE${heroAlertLabel}</button>
          <button id="btn-talk-innkeeper" class="retro-btn" type="button">VAREK · GUARDAR</button>
        </div>
      </section>
    </div>
  `;

  container.querySelector('#tavern-btn-menu')?.addEventListener('click', () => {
    handlers.onBackToTitle();
  });

  container.querySelector('#tavern-btn-mute')?.addEventListener('click', () => {
    handlers.onToggleMute();
  });

  container.querySelector('#tavern-btn-audio')?.addEventListener('click', () => {
    handlers.onToggleAudioPanel();
  });

  container.querySelector('#btn-start-run')?.addEventListener('click', () => {
    handlers.onStartRun();
  });

  container.querySelector('#btn-fast-travel-run')?.addEventListener('click', () => {
    handlers.onOpenFastTravel?.();
  });

  container.querySelector('#btn-tavern-backpack')?.addEventListener('click', () => {
    handlers.onOpenInventory();
  });

  container.querySelector('#btn-tavern-shop')?.addEventListener('click', () => {
    handlers.onOpenShop();
  });

  container.querySelector('#btn-tavern-cards')?.addEventListener('click', () => {
    handlers.onOpenCardLobby?.();
  });

  container.querySelector('#btn-tavern-hero')?.addEventListener('click', () => {
    handlers.onOpenHeroSheet?.();
  });

  container.querySelector('#btn-talk-innkeeper')?.addEventListener('click', () => {
    handlers.onOpenInnkeeperMenu();
  });
}
