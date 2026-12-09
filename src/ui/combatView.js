import { CLASSES } from '../data/classes.js';
import { getCombatStatusBadges, getNextEnemyIntent } from '../engine/combat.js';
import { getSpriteDataUrl, iconImgHtml } from './sprites.js';

function buildVfxLayerHtml(vfxList) {
  if (!Array.isArray(vfxList) || vfxList.length === 0) return '';
  const elements = [];

  if (vfxList.includes('slash_quick')) {
    elements.push('<div class="vfx-slash vfx-slash-quick"></div>');
  }
  if (vfxList.includes('slash_strong')) {
    elements.push('<div class="vfx-slash vfx-slash-strong"></div>');
    elements.push('<div class="vfx-ring vfx-ring-crimson"></div>');
  }
  if (vfxList.includes('crit_burst')) {
    elements.push('<div class="vfx-crit-flash"></div>');
    elements.push('<div class="vfx-crit-burst"></div>');
    elements.push('<div class="vfx-ring vfx-ring-gold"></div>');
  }
  if (vfxList.includes('skill_berserker')) {
    elements.push('<div class="vfx-slash vfx-slash-fury"></div>');
    elements.push('<div class="vfx-ring vfx-ring-crimson"></div>');
  }
  if (vfxList.includes('skill_rogue')) {
    elements.push('<div class="vfx-slash vfx-slash-shadow"></div>');
    elements.push('<div class="vfx-ring vfx-ring-violet"></div>');
  }
  if (vfxList.includes('miss_evade')) {
    elements.push('<div class="vfx-miss-whoosh"></div>');
  }
  if (vfxList.includes('boss_phase2')) {
    elements.push('<div class="vfx-phase2-wave"></div>');
  }
  if (vfxList.includes('status_poison')) {
    elements.push('<div class="vfx-status-aura vfx-aura-poison"></div>');
  }
  if (vfxList.includes('status_bleed')) {
    elements.push('<div class="vfx-status-aura vfx-aura-bleed"></div>');
  }
  if (vfxList.includes('status_stun')) {
    elements.push('<div class="vfx-status-aura vfx-aura-stun"></div>');
  }
  if (vfxList.includes('defend_guard')) {
    elements.push('<div class="vfx-guard-shield"></div>');
  }
  if (vfxList.includes('heal_aura')) {
    elements.push('<div class="vfx-status-aura vfx-aura-heal"></div>');
  }

  return elements.join('');
}

export function renderCombatView(container, run, combatSpeed, handlers, isFreshAction = false) {
  const combat = run.combat;
  if (!combat) return;

  const cls = CLASSES[run.classId];
  const enemy = combat.enemy;
  const skillCd = combat.skillCooldown;
  const badges = getCombatStatusBadges(combat);
  const nextIntent = getNextEnemyIntent(combat);
  const statuses = combat.playerStatuses || {};
  const isStunned = (statuses.stunnedTurns || 0) > 0;
  const vfxList = isFreshAction ? (combat.lastVfx || []) : [];
  const animMult = combatSpeed === 2 ? 0.52 : 1;

  const enemyPopups = isFreshAction
    ? (combat.lastPopups || []).filter((p) => p.target === 'enemy')
    : [];
  const enemyAnimClass =
    isFreshAction && combat.lastEnemyAnim ? `anim-${combat.lastEnemyAnim}` : '';

  let shakeClass = '';
  if (isFreshAction) {
    if (vfxList.includes('crit_burst') || vfxList.includes('boss_phase2')) {
      shakeClass = 'vfx-shake-heavy';
    } else if (vfxList.includes('slash_strong') || vfxList.includes('player_hurt')) {
      shakeClass = 'vfx-shake-light';
    }
  }

  const phase2Class = combat.bossPhase2 ? 'boss-phase2' : '';

  container.classList.remove('vfx-shake-light', 'vfx-shake-heavy');
  container.style.setProperty('--anim-mult', String(animMult));
  container.style.backgroundImage = "url('assets/combat-bg-forest.jpg')";
  container.innerHTML = `
    <div class="combat-top-bar ${phase2Class}">
      <div style="display:flex;gap:6px;align-items:center;">
        <button class="retro-btn ${combatSpeed === 1 ? 'primary' : ''}" data-speed="1">1X</button>
        <button class="retro-btn ${combatSpeed === 2 ? 'primary' : ''}" data-speed="2">2X</button>
      </div>
      <div class="combat-turn">
        TURNO ${combat.turn}${combat.bossPhase2 ? ` · FASE II` : ''}${combat.corruptionTier !== 'lucid' ? ` · ${combat.corruptionLabel}` : ''}
      </div>
      <div class="muted-text" style="font-size:17px;">Precisión ${Math.min(100, combat.accuracy + (combat.weaponAccuracyBonus || 0))}% · Teclas [1-4]</div>
    </div>

    <div class="combat-middle ${shakeClass}">
      <div class="combat-arena ${phase2Class}">
        <div class="enemy-sprite-stage ${phase2Class}">
          <div class="enemy-float-layer" aria-hidden="true">
            ${enemyPopups
              .map(
                (p, idx) =>
                  `<span class="float-text ${p.kind}" style="animation-delay:${Math.round(idx * 120 * animMult)}ms">${p.text}</span>`
              )
              .join('')}
          </div>
          <div class="combat-vfx-layer" aria-hidden="true">
            ${buildVfxLayerHtml(vfxList)}
          </div>
          <div class="enemy-portrait-frame ${enemy.isBoss ? 'is-boss' : ''} ${phase2Class} ${enemyAnimClass}">
            <img class="enemy-portrait-art" src="${enemy.portrait || getSpriteDataUrl(enemy.sprite)}" alt="${enemy.name}">
            ${enemy.isBoss ? `<span class="boss-frame-tag">${combat.bossPhase2 ? 'FASE II' : 'JEFE'}</span>` : ''}
          </div>
        </div>
        <div class="combat-log" id="combat-log">
          ${combat.log.map((line) => `<div>&gt; ${line}</div>`).join('')}
        </div>
      </div>

      <div class="enemy-card ${phase2Class}">
        <div class="enemy-name">${enemy.name.toUpperCase()}${enemy.isBoss ? (combat.bossPhase2 ? ' · FASE II' : ' (JEFE)') : ''}</div>
        <div class="enemy-stats-grid">
          <div>${iconImgHtml('heart')} HP ${enemy.hp}/${enemy.maxHp}</div>
          <div>${iconImgHtml('armor_heavy')} ARM ${enemy.armor}</div>
          <div>${iconImgHtml('sword')} ATQ ${enemy.attack}</div>
        </div>
        <div class="enemy-intent-box tone-${nextIntent.tone || 'warn'}">
          <div class="enemy-intent-head">PRÓXIMA ACCIÓN</div>
          <div class="enemy-intent-name">${nextIntent.label.toUpperCase()}</div>
          <div class="enemy-intent-detail">${nextIntent.summary}</div>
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
      <button class="combat-btn" data-action="quick" ${combat.status !== 'active' || isStunned ? 'disabled' : ''}>
        <span>[1] ATAQUE RÁPIDO</span>
        <span class="combat-btn-sub">${isStunned ? 'Aturdido (1T)' : `${run.player.attack} daño · +10% Prec. · +5% Suerte`}</span>
      </button>
      ${
        isStunned
          ? `
            <button class="combat-btn primary defend-btn" data-action="defend" ${combat.status !== 'active' ? 'disabled' : ''}>
              <span>[2] DEFENDER (-50%)</span>
              <span class="combat-btn-sub">Mitiga daño y evita aturdir</span>
            </button>
          `
          : `
            <button class="combat-btn" data-action="strong" ${combat.status !== 'active' ? 'disabled' : ''}>
              <span>[2] ATAQUE FUERTE</span>
              <span class="combat-btn-sub">${Math.round(run.player.attack * 1.45)} daño · -10% Precisión</span>
            </button>
          `
      }
      <button class="combat-btn" data-action="potion" ${combat.status !== 'active' ? 'disabled' : ''}>
        <span>[3] POCIÓN</span>
        <span class="combat-btn-sub">Usar frasco rápido</span>
      </button>
      <button class="combat-btn" data-action="skill" ${combat.status !== 'active' || skillCd > 0 || isStunned ? 'disabled' : ''}>
        <span>[4] ${cls.skill.name.toUpperCase()}</span>
        <span class="combat-btn-sub">${isStunned ? 'Aturdido (1T)' : skillCd > 0 ? `Recarga: ${skillCd}` : 'Habilidad de clase'}</span>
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
