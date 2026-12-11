import { CLASSES } from '../data/classes.js';
import { getItemData } from '../data/items.js';
import { MAX_MOMENTUM, getCombatStatusBadges, getNextEnemyIntent } from '../engine/combat.js';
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
  if (vfxList.includes('finisher_berserker')) {
    elements.push('<div class="vfx-finisher-flash vfx-finisher-crimson"></div>');
    elements.push('<div class="vfx-slash vfx-slash-fury"></div>');
    elements.push('<div class="vfx-slash vfx-slash-strong"></div>');
    elements.push('<div class="vfx-ring vfx-ring-gold"></div>');
  }
  if (vfxList.includes('finisher_rogue')) {
    elements.push('<div class="vfx-finisher-flash vfx-finisher-violet"></div>');
    elements.push('<div class="vfx-slash vfx-slash-shadow"></div>');
    elements.push('<div class="vfx-crit-burst"></div>');
    elements.push('<div class="vfx-ring vfx-ring-violet"></div>');
  }
  if (vfxList.includes('riposte_counter')) {
    elements.push('<div class="vfx-slash vfx-slash-riposte"></div>');
    elements.push('<div class="vfx-ring vfx-ring-cyan"></div>');
  }
  if (vfxList.includes('stagger_break')) {
    elements.push('<div class="vfx-break-wave"></div>');
    elements.push('<div class="vfx-crit-flash"></div>');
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
  if (vfxList.includes('status_vulnerable')) {
    elements.push('<div class="vfx-status-aura vfx-aura-vuln"></div>');
  }
  if (vfxList.includes('defend_guard')) {
    elements.push('<div class="vfx-guard-shield"></div>');
  }
  if (vfxList.includes('heal_aura')) {
    elements.push('<div class="vfx-status-aura vfx-aura-heal"></div>');
  }
  if (vfxList.includes('player_hurt')) {
    elements.push('<div class="vfx-player-hurt-flash"></div>');
  }

  return elements.join('');
}

export function renderCombatView(container, run, combatSpeed, handlers, isFreshAction = false) {
  const combat = run.combat;
  if (!combat) return;

  const cls = CLASSES[run.classId] || CLASSES.berserker;
  const finisher = cls.finisher || { name: 'Remate', cost: 2 };
  const enemy = combat.enemy;
  const badges = getCombatStatusBadges(combat);
  const nextIntent = getNextEnemyIntent(combat);
  const statuses = combat.playerStatuses || {};
  const enemyStatuses = combat.enemyStatuses || {};
  const isStunned = (statuses.stunnedTurns || 0) > 0;
  const isEnemyBroken = (enemyStatuses.brokenTurns || 0) > 0;
  const momentum = combat.momentum || 0;
  const maxMomentum = combat.maxMomentum || MAX_MOMENTUM;
  const posture = enemy.posture ?? enemy.maxPosture ?? 3;
  const maxPosture = enemy.maxPosture || 3;
  const hpPct = Math.max(0, Math.min(100, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100)));

  const nextPotionId = Array.isArray(run.player?.potions)
    ? run.player.potions.find((id) => id !== null)
    : null;
  const nextPotion = nextPotionId ? getItemData(nextPotionId) : null;
  const hasPotion = Boolean(nextPotionId);

  const shouldHighlightGuard =
    isStunned ||
    (!isEnemyBroken &&
      ((nextIntent.mult || 1) >= 1.4 ||
        Boolean(nextIntent.ignoreArmor) ||
        nextIntent.applyStatus?.type === 'stun' ||
        nextIntent.stealGold > 0 ||
        nextIntent.corruptSteps > 0));

  const vfxList = isFreshAction ? combat.lastVfx || [] : [];
  const animMult = combatSpeed === 2 ? 0.52 : 1;

  const enemyPopups = isFreshAction
    ? (combat.lastPopups || []).filter((p) => p.target === 'enemy')
    : [];
  const enemyAnimClass =
    isFreshAction && combat.lastEnemyAnim ? `anim-${combat.lastEnemyAnim}` : '';

  let shakeClass = '';
  if (isFreshAction) {
    if (
      vfxList.includes('crit_burst') ||
      vfxList.includes('boss_phase2') ||
      vfxList.includes('stagger_break') ||
      vfxList.includes('finisher_berserker') ||
      vfxList.includes('finisher_rogue')
    ) {
      shakeClass = 'vfx-shake-heavy';
    } else if (
      vfxList.includes('slash_strong') ||
      vfxList.includes('riposte_counter') ||
      vfxList.includes('player_hurt')
    ) {
      shakeClass = 'vfx-shake-light';
    }
  }

  const phase2Class = combat.bossPhase2 ? 'boss-phase2' : '';
  const skillCost = cls.skill.cost || 1;
  const finisherCost = finisher.cost || 2;
  const skillReady = combat.status === 'active' && !isStunned && momentum >= skillCost;
  const finisherReady = combat.status === 'active' && !isStunned && momentum >= finisherCost;

  const skillSub = isStunned
    ? 'Aturdido (1T)'
    : momentum < skillCost
      ? `Requiere ${skillCost} ⚡`
      : run.classId === 'berserker'
        ? 'Sangrado 3T · Furia +30%'
        : 'Veneno 3T · Vuln +30% · Evasión';

  const finisherSub = isStunned
    ? 'Aturdido (1T)'
    : momentum < finisherCost
      ? `Requiere ${finisherCost} ⚡`
      : run.classId === 'berserker'
        ? '1.85–2.4× · Perf. 50% ARM'
        : '1.55–2.17× · +45% Suerte';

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
        TURNO ${combat.turn}${combat.bossPhase2 ? ' · FASE II' : ''}${combat.corruptionTier !== 'lucid' ? ` · ${combat.corruptionLabel}` : ''}
      </div>
      <div class="momentum-meter" title="Impulso acumulado para Táctica y Remate (máx. ${maxMomentum})">
        <span class="momentum-label">IMPULSO</span>
        <span class="momentum-pips">
          ${Array.from({ length: maxMomentum }, (_, i) => `<i class="momentum-pip ${i < momentum ? 'filled' : ''}"></i>`).join('')}
        </span>
        <span class="momentum-val">${momentum}/${maxMomentum} ⚡</span>
      </div>
      <div class="muted-text" style="font-size:16px;">Prec. ${Math.min(100, combat.accuracy + (combat.weaponAccuracyBonus || 0))}% · [1-6]</div>
    </div>

    <div class="combat-middle ${shakeClass}">
      <div class="combat-arena ${phase2Class}">
        <div class="enemy-sprite-stage ${phase2Class}">
          <div class="enemy-float-layer" aria-hidden="true">
            ${enemyPopups
              .map(
                (p, idx) =>
                  `<span class="float-text ${p.kind}" style="animation-delay:${Math.round(idx * 110 * animMult)}ms">${p.text}</span>`
              )
              .join('')}
          </div>
          <div class="combat-vfx-layer" aria-hidden="true">
            ${buildVfxLayerHtml(vfxList)}
          </div>
          <div class="enemy-portrait-frame ${enemy.isBoss ? 'is-boss' : ''} ${isEnemyBroken ? 'is-broken' : ''} ${phase2Class} ${enemyAnimClass}">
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
        <div class="enemy-hp-bar" aria-label="Vida enemiga ${enemy.hp}/${enemy.maxHp}">
          <div class="enemy-hp-fill" style="width:${hpPct}%"></div>
        </div>
        <div class="enemy-stats-grid">
          <div>${iconImgHtml('heart')} HP ${enemy.hp}/${enemy.maxHp}</div>
          <div>${iconImgHtml('armor_heavy')} ARM ${enemy.armor}</div>
          <div>${iconImgHtml('sword')} ATQ ${enemy.attack}</div>
        </div>
        <div class="enemy-posture-row ${isEnemyBroken ? 'is-broken' : ''}">
          <span class="posture-label">${isEnemyBroken ? '¡QUEBRADO!' : 'POSTURA'}</span>
          <span class="posture-pips">
            ${Array.from({ length: maxPosture }, (_, i) => `<i class="posture-pip ${!isEnemyBroken && i < posture ? 'filled' : ''}"></i>`).join('')}
          </span>
          <span class="posture-val">${isEnemyBroken ? 0 : posture}/${maxPosture} ⛨</span>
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
        <span class="combat-btn-sub">${isStunned ? 'Aturdido (1T)' : `${run.player.attack} daño · +10% Prec · +1 ⚡`}</span>
      </button>
      <button class="combat-btn" data-action="strong" ${combat.status !== 'active' || isStunned ? 'disabled' : ''}>
        <span>[2] ROMPEGUARDIA</span>
        <span class="combat-btn-sub">${isStunned ? 'Aturdido (1T)' : `${Math.round(run.player.attack * 1.4)} daño · -2 ⛨ · -10% Prec`}</span>
      </button>
      <button class="combat-btn ${shouldHighlightGuard ? 'defend-btn' : ''}" data-action="defend" ${combat.status !== 'active' ? 'disabled' : ''}>
        <span>[3] GUARDIA / PARRY</span>
        <span class="combat-btn-sub">${isStunned ? 'Despeja aturdir · -55% daño · +1 ⚡' : '-55% daño · Contraataque · +1 ⚡'}</span>
      </button>
      <button class="combat-btn ${skillReady ? 'is-ready' : ''}" data-action="skill" ${!skillReady ? 'disabled' : ''}>
        <span>[4] ${cls.skill.name.toUpperCase()} (${skillCost}⚡)</span>
        <span class="combat-btn-sub">${skillSub}</span>
      </button>
      <button class="combat-btn ${finisherReady ? 'is-ready finisher-btn' : ''}" data-action="finisher" ${!finisherReady ? 'disabled' : ''}>
        <span>[5] ${finisher.name.toUpperCase()} (${finisherCost}⚡)</span>
        <span class="combat-btn-sub">${finisherSub}</span>
      </button>
      <button class="combat-btn" data-action="potion" ${combat.status !== 'active' || !hasPotion ? 'disabled' : ''}>
        <span>[6] POCIÓN RÁPIDA</span>
        <span class="combat-btn-sub">${hasPotion ? `${nextPotion?.name || 'Frasco'} (libre)` : 'Sin frascos rápidos'}</span>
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
