import { CLASSES, getClassVariant } from '../data/classes.js';
import {
  INNKEEPER_NAME,
  INNKEEPER_PORTRAIT,
  getInnkeeperIntroLines,
} from '../data/tavernLore.js';
import { computePlayerStats, getUpgradeCost } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

export function renderTavern(
  container,
  meta,
  { selectedClassId, selectedGender, heroName, introStep },
  audioState,
  handlers
) {
  const cls = CLASSES[selectedClassId] || CLASSES.berserker;
  const variant = getClassVariant(cls.id, selectedGender);
  const displayName = heroName?.trim() || variant.defaultName;
  const level = meta.classLevels[cls.id] || 1;
  const stats = computePlayerStats(cls.id, level, {}, false);
  const upgradeCost = getUpgradeCost(level);
  const canUpgrade = meta.knowledge >= upgradeCost;
  const muted = Boolean(audioState?.muted);

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";

  if (introStep !== null && introStep !== undefined) {
    const lines = getInnkeeperIntroLines({
      heroName: displayName,
      classTitle: variant.classTitle,
      gender: selectedGender,
    });
    const safeIdx = Math.max(0, Math.min(lines.length - 1, introStep));
    const isLast = safeIdx === lines.length - 1;

    container.innerHTML = `
      <div class="tavern-layout">
        <div class="tavern-top">
          <div class="tavern-brand">
            <div class="tavern-title">EL ÚLTIMO RESCOLDO</div>
            <p class="tavern-subtitle">Taberna de paso en las lindes de Dark Adre.</p>
            <div class="tavern-audio-controls">
              <button id="tavern-btn-menu" class="retro-btn" type="button">MENÚ</button>
              <button id="tavern-btn-mute" class="retro-btn" type="button">
                ${muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]'}
              </button>
              <button id="tavern-btn-audio" class="retro-btn" type="button">VOLUMEN</button>
            </div>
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

  container.innerHTML = `
    <div class="tavern-layout">
      <div class="tavern-top">
        <div class="tavern-brand">
          <div class="tavern-title">DARK ADRE</div>
          <p class="tavern-subtitle">El fuego de El Último Rescoldo crepita antes de cruzar el valle maldito.</p>
          <div class="tavern-meta-row">
            <span>CONOCIMIENTO: ${meta.knowledge}</span>
            <span>VICTORIAS: ${meta.victories}</span>
          </div>
          <div class="tavern-audio-controls">
            <button id="tavern-btn-menu" class="retro-btn" type="button">MENÚ</button>
            <button id="tavern-btn-mute" class="retro-btn" type="button">
              ${muted ? 'AUDIO: OFF [M]' : 'AUDIO: ON [M]'}
            </button>
            <button id="tavern-btn-audio" class="retro-btn" type="button">VOLUMEN</button>
          </div>
        </div>

        <div class="tavern-board">
          <div class="board-head">
            <span class="board-class-name">${displayName.toUpperCase()} · ${variant.classTitle.toUpperCase()}</span>
            <span class="board-level">NV ${level} · ${cls.subtitle}</span>
          </div>

          <div class="board-stats four-cols">
            <div class="board-stat">
              <div class="muted-text">VIDA</div>
              <div class="board-stat-val">${iconImgHtml('heart')}<span>${stats.maxHp}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">ARMADURA</div>
              <div class="board-stat-val">${iconImgHtml('armor_heavy')}<span>${stats.armor}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">ATAQUE</div>
              <div class="board-stat-val">${iconImgHtml('sword')}<span>${stats.attack}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">SUERTE</div>
              <div class="board-stat-val">${iconImgHtml('crit')}<span>${stats.luck}%</span></div>
            </div>
          </div>

          <div class="board-skill-row">
            <div>
              <div class="board-skill-title">${cls.skill.name.toUpperCase()}</div>
              <p class="board-skill-desc">${cls.skill.description}</p>
            </div>
            <div class="board-actions">
              <button id="btn-upgrade-class" class="retro-btn" ${canUpgrade ? '' : 'disabled'}>
                MEJORAR (${upgradeCost} CONOC.)
              </button>
              <button id="btn-start-run" class="retro-btn primary">
                SALIR AL VALLE
              </button>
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
              <button id="btn-change-char" class="retro-btn" type="button">CAMBIAR PERSONAJE</button>
            </div>
          </div>
        </div>

        <div class="hero-card" id="btn-talk-innkeeper">
          <img src="${INNKEEPER_PORTRAIT}" alt="${INNKEEPER_NAME}">
          <div class="hero-card-info">
            <h3>${INNKEEPER_NAME}</h3>
            <div class="hero-card-sub">Posadero de El Último Rescoldo</div>
            <p class="hero-card-quote">«Si vas a cruzar la niebla, más vale que recuerdes mis advertencias.»</p>
            <div class="tavern-audio-controls" style="margin-top:8px;">
              <button class="retro-btn" type="button">ESCUCHAR AL TABERNERO</button>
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

  container.querySelector('#btn-start-run')?.addEventListener('click', () => {
    handlers.onStartRun();
  });

  container.querySelector('#btn-change-char')?.addEventListener('click', () => {
    handlers.onChangeCharacter();
  });

  container.querySelector('#btn-talk-innkeeper')?.addEventListener('click', () => {
    handlers.onReplayIntro();
  });
}
