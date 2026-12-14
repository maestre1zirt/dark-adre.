import { AREA_KEYS, AREA_ORDER, getAreaConfig } from '../data/areas.js';
import { CLASSES, getClassVariant } from '../data/classes.js';
import {
  INNKEEPER_NAME,
  INNKEEPER_PORTRAIT,
  getInnkeeperIntroLines,
} from '../data/tavernLore.js';
import { getMaxStepsForAdaptation } from '../engine/corruption.js';
import {
  BACKPACK_SIZE,
  computePlayerStats,
  countBackpackItems,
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
  const maxSteps = getMaxStepsForAdaptation(stats.adaptation);
  const bagUsed = countBackpackItems(inventory?.backpack);
  const gold = inventory?.gold ?? 15;
  const unlockedAreas = Array.isArray(meta.unlockedAreas) ? meta.unlockedAreas : [1];
  const ownedKeys = Array.isArray(meta.keys) ? meta.keys : [];
  const currentArea = getAreaConfig(activeAreaId);

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";

  const topControlsHtml = `
    <div class="tavern-audio-controls">
      <button id="tavern-btn-menu" class="retro-btn" type="button">MENÚ</button>
      <button id="tavern-btn-mute" class="retro-btn" type="button">
        ${muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]'}
      </button>
      <button id="tavern-btn-audio" class="retro-btn" type="button">VOLUMEN</button>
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
            <p class="tavern-subtitle">Taberna de paso en las lindes de Dark Adre.</p>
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
                ${isLast ? 'PREPARAR EXPEDICIÓN' : 'SIGUIENTE'}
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
            <p class="tavern-subtitle">Libro de registro de aventureros y crónica del valle.</p>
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
            <p class="dialogue-text">«¿Qué necesitas, ${displayName}? Si quieres dejar constancia de tus hazañas en mi libro antes de cruzar la niebla, guarda en una de mis tres ranuras.»</p>
            <div class="innkeeper-menu-actions">
              <button id="inn-cards-btn" class="retro-btn primary" type="button">MESA DE CARTAS (DUELO)</button>
              <button id="inn-shop-btn" class="retro-btn primary" type="button">TIENDA DE VAREK (COMPRAR / VENDER)</button>
              <button id="inn-save-btn" class="retro-btn" type="button">GUARDAR PARTIDA (3 SLOTS)</button>
              <button id="inn-lore-btn" class="retro-btn" type="button">ESCUCHAR SOBRE DARK ADRE</button>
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

  const statItems = [
    { key: 'maxHp', label: 'VIDA', icon: 'heart', val: `${stats.maxHp}`, gain: '+4 HP' },
    { key: 'armor', label: 'ARMADURA', icon: 'armor_heavy', val: `${stats.armor}`, gain: '+1 ARM' },
    { key: 'attack', label: 'ATAQUE', icon: 'sword', val: `${stats.attack}`, gain: '+1 ATQ' },
    { key: 'luck', label: 'SUERTE', icon: 'crit', val: `${stats.luck}%`, gain: '+3% SUE' },
    { key: 'adaptation', label: 'ADAPT.', icon: 'adaptation', val: `${stats.adaptation}`, gain: '+1 (+3p)' },
  ];

  container.innerHTML = `
    <div class="tavern-layout">
      <div class="tavern-top">
        <div class="tavern-brand">
          <div class="tavern-title">DARK ADRE</div>
          <p class="tavern-subtitle">El fuego de El Último Rescoldo crepita antes de cruzar el valle maldito.</p>
          <div class="tavern-meta-row">
            <div class="tavern-meta-card">
              <span class="tavern-meta-label">CONOC.</span>
              <span class="tavern-meta-val">${meta.knowledge}</span>
            </div>
            <div class="tavern-meta-card">
              <span class="tavern-meta-label">VICTORIAS</span>
              <span class="tavern-meta-val">${meta.victories}</span>
            </div>
            <div class="tavern-meta-card">
              <span class="tavern-meta-label">ORO</span>
              <span class="tavern-meta-val gold">${iconImgHtml('gold')}<span>${gold}</span></span>
            </div>
          </div>
          ${topControlsHtml}
          ${
            ownedKeys.length > 0
              ? `<div class="tavern-keys-row">${ownedKeys
                  .map((kid) => `<span class="key-badge">🗝 ${(AREA_KEYS[kid]?.name || kid).toUpperCase()}</span>`)
                  .join('')}</div>`
              : ''
          }
          ${tavernNotice ? `<div class="tavern-notice">${tavernNotice}</div>` : ''}
        </div>

        <div class="tavern-board wide-board">
          <div class="board-head">
            <span class="board-class-name">${displayName.toUpperCase()} · ${variant.classTitle.toUpperCase()}</span>
            <span class="board-level">NV ${level} · ${maxSteps} PASOS MÁX.</span>
          </div>

          <div class="area-selector-row">
            ${AREA_ORDER.map((id) => {
              const area = getAreaConfig(id);
              const unlocked = unlockedAreas.includes(id);
              const active = currentArea.id === id;
              return `
                <button
                  type="button"
                  class="area-pill ${active ? 'active' : ''}"
                  data-select-area="${id}"
                  ${unlocked ? '' : 'disabled title="Derrota al Jefe anterior y abre su Portón para desbloquear"'}
                >
                  ${unlocked ? `${area.shortName} · ${area.name.split('· ')[1]} <span class="area-rec-lvl">${area.recommendedLevel}</span>` : `${area.shortName} (SELLADA)`}
                </button>
              `;
            }).join('')}
          </div>

          ${
            unspent > 0
              ? `<div class="unspent-banner">PUNTOS POR ASIGNAR: ${unspent} — ELIGE UNA ESTADÍSTICA (+)</div>`
              : ''
          }

          <div class="board-stats five-cols">
            ${statItems
              .map(
                (st) => `
                  <div class="board-stat">
                    <div class="muted-text">${st.label}</div>
                    <div class="board-stat-val">${iconImgHtml(st.icon)}<span>${st.val}</span></div>
                    ${
                      unspent > 0
                        ? `<button class="retro-btn primary stat-alloc-btn" data-alloc-stat="${st.key}" type="button" title="Asignar +1 punto (${st.gain})">+ (${st.gain})</button>`
                        : ''
                    }
                  </div>
                `
              )
              .join('')}
          </div>

          <div class="board-skill-row">
            <div>
              <div class="board-skill-title">${cls.skill.name.toUpperCase()}</div>
              <p class="board-skill-desc">${cls.skill.description}</p>
            </div>
            <div class="board-actions">
              <button id="btn-upgrade-class" class="retro-btn" ${canUpgrade ? '' : 'disabled'}>
                SUBIR NIVEL (${upgradeCost} CONOC.)
              </button>
              <button id="btn-start-run" class="retro-btn primary">
                SALIR AL VALLE
              </button>
              ${
                unlockedWaystones.length > 0
                  ? `<button id="btn-fast-travel-run" class="retro-btn" type="button" title="Viajar directo a una Piedra de Senda desbloqueada (-3 pasos)">VIAJE RÁPIDO (3 PASOS)</button>`
                  : ''
              }
            </div>
          </div>
        </div>
      </div>

      <div class="tavern-hub-bottom">
        <div class="hero-card selected" style="cursor:default;transform:none;">
          <img src="${variant.portrait}" alt="${displayName}">
          <div class="hero-card-info">
            <h3>${displayName} · ${variant.classTitle} Nv.${level}</h3>
            <div class="hero-card-sub">${variant.label} · ${cls.subtitle}</div>
            <p class="hero-card-quote">${cls.quote}</p>
            <div class="tavern-audio-controls" style="margin-top:8px;">
              <button id="btn-tavern-backpack" class="retro-btn" type="button">MOCHILA / FORJA [I] (${bagUsed}/${BACKPACK_SIZE})</button>
              <button id="btn-tavern-shop" class="retro-btn primary" type="button">TIENDA</button>
              <button id="btn-tavern-cards" class="retro-btn primary" type="button">MESA DE CARTAS</button>
              <button id="btn-change-char" class="retro-btn" type="button">CAMBIAR PERSONAJE</button>
            </div>
          </div>
        </div>

        <div class="hero-card" id="btn-talk-innkeeper">
          <img src="${INNKEEPER_PORTRAIT}" alt="${INNKEEPER_NAME}">
          <div class="hero-card-info">
            <h3>${INNKEEPER_NAME}</h3>
            <div class="hero-card-sub">Posadero · Guardar partida (3 slots)</div>
            <p class="hero-card-quote">«Habla conmigo para guardar tu partida en el libro o escuchar sobre estas tierras.»</p>
            <div class="tavern-audio-controls" style="margin-top:8px;">
              <button class="retro-btn primary" type="button">HABLAR CON VAREK</button>
            </div>
          </div>
        </div>
      </div>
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

  container.querySelector('#btn-upgrade-class')?.addEventListener('click', () => {
    handlers.onUpgradeClass(cls.id);
  });

  container.querySelectorAll('[data-alloc-stat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onAllocateStat(cls.id, btn.dataset.allocStat);
    });
  });

  container.querySelectorAll('[data-select-area]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onSelectArea?.(Number(btn.dataset.selectArea));
    });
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

  container.querySelector('#btn-change-char')?.addEventListener('click', () => {
    handlers.onChangeCharacter();
  });

  container.querySelector('#btn-talk-innkeeper')?.addEventListener('click', () => {
    handlers.onOpenInnkeeperMenu();
  });
}
