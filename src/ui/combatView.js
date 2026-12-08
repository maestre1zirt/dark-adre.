import { CLASSES } from '../data/classes.js';
import { getCombatStatusBadges } from '../engine/combat.js';
import { getSpriteDataUrl, iconImgHtml } from './sprites.js';

export function renderCombatView(container, run, combatSpeed, handlers, isFreshAction = false) {
  const combat = run.combat;
  if (!combat) return;

  const cls = CLASSES[run.classId];
  const enemy = combat.enemy;
  const skillCd = combat.skillCooldown;
  const badges = getCombatStatusBadges(combat);
  const animMult = combatSpeed === 2 ? 0.52 : 1;

  const enemyPopups = isFreshAction
    ? (combat.lastPopups || []).filter((p) => p.target === 'enemy')
    : [];
  const enemyAnimClass =
    isFreshAction && combat.lastEnemyAnim ? `anim-${combat.lastEnemyAnim}` : '';

  container.style.setProperty('--anim-mult', String(animMult));
  container.style.backgroundImage = "url('assets/combat-bg-forest.jpg')";
  container.innerHTML = `
    <div class="combat-top-bar">
      <div style="display:flex;gap:6px;align-items:center;">
        <button class="retro-btn ${combatSpeed === 1 ? 'primary' : ''}" data-speed="1">1X</button>
        <button class="retro-btn ${combatSpeed === 2 ? 'primary' : ''}" data-speed="2">2X</button>
      </div>
      <div class="combat-turn">TURNO ${combat.turn}${combat.corruptionTier !== 'lucid' ? ` · ${combat.corruptionLabel}` : ''}</div>
      <div class="muted-text" style="font-size:17px;">Precisión ${Math.min(100, combat.accuracy + (combat.weaponAccuracyBonus || 0))}% · Teclas [1-4]</div>
    </div>

    <div class="combat-middle">
      <div class="combat-arena">
        <div class="enemy-sprite-stage">
          <div class="enemy-float-layer" aria-hidden="true">
            ${enemyPopups
              .map(
                (p, idx) =>
                  `<span class="float-text ${p.kind}" style="animation-delay:${Math.round(idx * 120 * animMult)}ms">${p.text}</span>`
              )
              .join('')}
          </div>
          <img class="enemy-sprite-canvas ${enemyAnimClass}" src="${getSpriteDataUrl(enemy.sprite)}" alt="${enemy.name}">
        </div>
        <div class="combat-log" id="combat-log">
          ${combat.log.map((line) => `<div>&gt; ${line}</div>`).join('')}
        </div>
      </div>

      <div class="enemy-card">
        <div class="enemy-name">${enemy.name.toUpperCase()}${enemy.isBoss ? ' (JEFE)' : ''}</div>
        <div class="enemy-stats-grid">
          <div>${iconImgHtml('heart')} HP ${enemy.hp}/${enemy.maxHp}</div>
          <div>${iconImgHtml('armor_heavy')} ARM ${enemy.armor}</div>
          <div>${iconImgHtml('sword')} ATQ ${enemy.attack}</div>
        </div>
        ${
          badges.enemy.length > 0
            ? `<div class="status-chips enemy-chips">${badges.enemy
                .map((b) => `<span class="status-chip ${b.tone}">${b.label}</span>`)
                .join('')}</div>`
            : ''
        }
        <div class="enemy-passive">${enemy.passive}</div>
      </div>
    </div>

    ${
      badges.player.length > 0
        ? `<div class="status-chips player-status-strip">${badges.player
            .map((b) => `<span class="status-chip ${b.tone}">${b.label}</span>`)
            .join('')}</div>`
        : ''
    }

    <div class="combat-actions">
      <button class="combat-btn" data-action="quick" ${combat.status !== 'active' ? 'disabled' : ''}>
        <span>[1] ATAQUE RÁPIDO</span>
        <span class="combat-btn-sub">${run.player.attack} daño · +10% Prec. · +5% Suerte</span>
      </button>
      <button class="combat-btn" data-action="strong" ${combat.status !== 'active' ? 'disabled' : ''}>
        <span>[2] ATAQUE FUERTE</span>
        <span class="combat-btn-sub">${Math.round(run.player.attack * 1.45)} daño · -10% Precisión</span>
      </button>
      <button class="combat-btn" data-action="potion" ${combat.status !== 'active' ? 'disabled' : ''}>
        <span>[3] POCIÓN</span>
        <span class="combat-btn-sub">Usar frasco rápido</span>
      </button>
      <button class="combat-btn" data-action="skill" ${combat.status !== 'active' || skillCd > 0 ? 'disabled' : ''}>
        <span>[4] ${cls.skill.name.toUpperCase()}</span>
        <span class="combat-btn-sub">${skillCd > 0 ? `Recarga: ${skillCd}` : 'Habilidad de clase'}</span>
      </button>
    </div>
  `;

  const logEl = container.querySelector('#combat-log');
  if (logEl) logEl.scrollTop = logEl.scrollHeight;

  container.querySelectorAll('[data-speed]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onSpeedChange(Number(btn.dataset.speed)));
  });

  container.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => handlers.onCombatAction(btn.dataset.action));
  });
}
