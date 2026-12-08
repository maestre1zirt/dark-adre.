import { CLASS_ORDER, CLASSES } from '../data/classes.js';
import { computePlayerStats, getUpgradeCost } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

export function renderTavern(container, meta, selectedClassId, audioState, handlers) {
  const cls = CLASSES[selectedClassId];
  const level = meta.classLevels[selectedClassId] || 1;
  const stats = computePlayerStats(selectedClassId, level, {}, false);
  const upgradeCost = getUpgradeCost(level);
  const canUpgrade = meta.knowledge >= upgradeCost;
  const muted = Boolean(audioState?.muted);

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";
  container.innerHTML = `
    <div class="tavern-layout">
      <div class="tavern-top">
        <div class="tavern-brand">
          <div class="tavern-title">DARK ADRE</div>
          <p class="tavern-subtitle">Elige tu aventurera junto al fuego antes de cruzar el bosque maldito.</p>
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
            <span class="board-class-name">${cls.name.toUpperCase()}</span>
            <span class="board-level">NV ${level} · ${cls.subtitle}</span>
          </div>

          <div class="board-stats">
            <div class="board-stat">
              <div class="muted-text">VIDA</div>
              <div class="board-stat-val">${iconImgHtml('heart')}<span>${stats.maxHp}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">ESCUDO</div>
              <div class="board-stat-val">${iconImgHtml('shield')}<span>${stats.maxShield}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">ATAQUE</div>
              <div class="board-stat-val">${iconImgHtml('sword')}<span>${stats.attack}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">ARMADURA</div>
              <div class="board-stat-val">${iconImgHtml('armor_heavy')}<span>${stats.armor}</span></div>
            </div>
            <div class="board-stat">
              <div class="muted-text">CRÍTICO</div>
              <div class="board-stat-val">${iconImgHtml('crit')}<span>${stats.crit}%</span></div>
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
                INICIAR EXPEDICIÓN
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="tavern-roster">
        ${CLASS_ORDER.map((id) => {
          const item = CLASSES[id];
          const isSelected = id === selectedClassId;
          const lv = meta.classLevels[id] || 1;
          return `
            <div class="hero-card ${isSelected ? 'selected' : ''}" data-class-id="${id}">
              <img src="${item.portrait}" alt="${item.name}">
              <div class="hero-card-info">
                <h3>${item.name} · Nv.${lv}</h3>
                <div class="hero-card-sub">${item.subtitle}</div>
                <p class="hero-card-quote">${item.quote}</p>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('.hero-card').forEach((card) => {
    card.addEventListener('click', () => {
      handlers.onSelectClass(card.dataset.classId);
    });
  });

  container.querySelector('#btn-upgrade-class')?.addEventListener('click', () => {
    handlers.onUpgradeClass(selectedClassId);
  });

  container.querySelector('#btn-start-run')?.addEventListener('click', () => {
    handlers.onStartRun(selectedClassId);
  });

  container.querySelector('#tavern-btn-menu')?.addEventListener('click', () => {
    handlers.onBackToTitle();
  });

  container.querySelector('#tavern-btn-mute')?.addEventListener('click', () => {
    handlers.onToggleMute();
  });

  container.querySelector('#tavern-btn-audio')?.addEventListener('click', () => {
    handlers.onToggleAudioPanel();
  });
}
