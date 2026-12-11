import { CLASS_ORDER, CLASSES, getClassVariant, getDefaultHeroName } from '../data/classes.js';
import { getMaxStepsForAdaptation } from '../engine/corruption.js';
import { computePlayerStats } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

export function renderCharacterSelect(
  container,
  { meta, selectedClassId, selectedGender, heroName },
  handlers
) {
  const cls = CLASSES[selectedClassId] || CLASSES.berserker;
  const variant = getClassVariant(cls.id, selectedGender);
  const level = meta.classLevels[cls.id] || 1;
  const stats = computePlayerStats(cls.id, meta.statPoints?.[cls.id], {});
  const currentName = heroName || variant.defaultName;

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";
  container.innerHTML = `
    <div class="charselect-layout">
      <div class="charselect-header">
        <div>
          <div class="title-version">FORJA DE EXPEDICIÓN · PC-98</div>
          <h2 class="charselect-title">ELIGE TU IDENTIDAD</h2>
        </div>
        <button id="cs-back-btn" class="retro-btn" type="button">VOLVER AL MENÚ</button>
      </div>

      <div class="charselect-grid">
        <div class="charselect-controls panel">
          <div class="cs-section">
            <div class="cs-label">CLASE</div>
            <div class="cs-toggle-row">
              ${CLASS_ORDER.map((id) => {
                const c = CLASSES[id];
                const v = getClassVariant(id, selectedGender);
                const active = id === cls.id;
                return `
                  <button
                    type="button"
                    class="retro-btn cs-choice-btn ${active ? 'primary' : ''}"
                    data-cs-class="${id}"
                  >
                    ${v.classTitle.toUpperCase()} · NV ${meta.classLevels[id] || 1}
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="cs-section">
            <div class="cs-label">SEXO</div>
            <div class="cs-toggle-row">
              <button
                type="button"
                class="retro-btn cs-choice-btn ${selectedGender === 'female' ? 'primary' : ''}"
                data-cs-gender="female"
              >
                MUJER
              </button>
              <button
                type="button"
                class="retro-btn cs-choice-btn ${selectedGender === 'male' ? 'primary' : ''}"
                data-cs-gender="male"
              >
                HOMBRE
              </button>
            </div>
          </div>

          <div class="cs-section">
            <div class="cs-label">NOMBRE</div>
            <div class="cs-name-row">
              <input
                id="hero-name-input"
                class="retro-input"
                type="text"
                maxlength="16"
                value="${currentName.replace(/"/g, '&quot;')}"
                placeholder="${variant.defaultName}"
              >
              <button id="cs-reset-name" class="retro-btn" type="button" title="Restaurar nombre sugerido">
                AUTO
              </button>
            </div>
          </div>

          <div class="cs-section">
            <div class="cs-label">KIT TÁCTICO · ${cls.skill.name.toUpperCase()} &amp; ${cls.finisher.name.toUpperCase()}</div>
            <p class="cs-skill-desc"><strong>[1⚡] ${cls.skill.name}:</strong> ${cls.skill.description}<br><strong>[2⚡] ${cls.finisher.name}:</strong> ${cls.finisher.description}</p>
          </div>
        </div>

        <div class="charselect-preview panel">
          <div class="cs-preview-top">
            <div class="cs-portrait-frame">
              <img src="${variant.portrait}" alt="${variant.classTitle}">
            </div>
            <div class="cs-preview-meta">
              <div class="board-class-name">${variant.classTitle.toUpperCase()}</div>
              <div class="board-level">NV ${level} · ${cls.subtitle}</div>
              <p class="hero-card-quote" style="margin-top:8px;">${cls.quote}</p>
            </div>
          </div>

          <div class="board-stats five-cols">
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
            <div class="board-stat">
              <div class="muted-text">ADAPT.</div>
              <div class="board-stat-val">${iconImgHtml('adaptation')}<span>${stats.adaptation}</span></div>
            </div>
          </div>
          <div class="muted-text" style="font-size:17px;text-align:center;">
            Reloj Corrupto inicial: ${getMaxStepsForAdaptation(stats.adaptation)} pasos máx.
          </div>

          <div class="cs-footer-actions">
            <button id="cs-enter-tavern" class="retro-btn primary cs-start-btn" type="button">
              ENTRAR A LA TABERNA
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#cs-back-btn')?.addEventListener('click', () => {
    handlers.onBackToMenu();
  });

  container.querySelectorAll('[data-cs-class]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onSelectClass(btn.dataset.csClass);
    });
  });

  container.querySelectorAll('[data-cs-gender]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onSelectGender(btn.dataset.csGender);
    });
  });

  const nameInput = container.querySelector('#hero-name-input');
  nameInput?.addEventListener('input', (e) => {
    handlers.onChangeName(e.target.value);
  });

  container.querySelector('#cs-reset-name')?.addEventListener('click', () => {
    const def = getDefaultHeroName(cls.id, selectedGender);
    if (nameInput) nameInput.value = def;
    handlers.onResetName(def);
  });

  container.querySelector('#cs-enter-tavern')?.addEventListener('click', () => {
    handlers.onConfirmTavern();
  });
}
