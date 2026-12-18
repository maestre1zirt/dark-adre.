import {
  CARD_OPPONENTS,
  CARD_OPPONENT_ORDER,
  getCardCatalogIds,
  getCardData,
  getCardIllustrationStats,
  getFieldConfig,
  getStarterDeckForClass,
} from '../data/cards.js';
import { getClassVariant } from '../data/classes.js';
import {
  BASE_MAX_ENERGY,
  getCardDuelBadges,
  getEffectiveCardPreview,
} from '../engine/cardCombat.js';
import { getActiveDeck } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

function buildTargetVfxHtml(vfxList) {
  if (!Array.isArray(vfxList) || vfxList.length === 0) return '';
  const elements = [];
  if (vfxList.includes('slash_quick')) {
    elements.push('<div class="vfx-slash vfx-slash-quick"></div>');
  }
  if (vfxList.includes('slash_twin')) {
    elements.push('<div class="vfx-slash vfx-slash-twin-a"></div>');
    elements.push('<div class="vfx-slash vfx-slash-twin-b"></div>');
  }
  if (vfxList.includes('slash_pierce')) {
    elements.push('<div class="vfx-slash-pierce"></div>');
    elements.push('<div class="vfx-ring vfx-ring-cyan"></div>');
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
  if (vfxList.includes('shield_barrier')) {
    elements.push('<div class="vfx-shield-dome"></div>');
    elements.push('<div class="vfx-shield-ring"></div>');
  }
  if (vfxList.includes('shield_break')) {
    elements.push('<div class="vfx-shield-shards"><i class="s1"></i><i class="s2"></i><i class="s3"></i><i class="s4"></i></div>');
  }
  if (vfxList.includes('riposte_aura')) {
    elements.push('<div class="vfx-riposte-glint"></div>');
  }
  if (vfxList.includes('armor_fortify')) {
    elements.push('<div class="vfx-ring vfx-ring-gold"></div>');
  }
  if (vfxList.includes('fury_aura')) {
    elements.push('<div class="vfx-fury-flames"></div>');
    elements.push('<div class="vfx-ring vfx-ring-crimson"></div>');
  }
  if (vfxList.includes('energy_spark')) {
    elements.push('<div class="vfx-energy-bolt"></div>');
    elements.push('<div class="vfx-ring vfx-ring-gold"></div>');
  }
  if (vfxList.includes('blood_pact')) {
    elements.push('<div class="vfx-blood-pulse"></div>');
  }
  if (vfxList.includes('hex_curse')) {
    elements.push('<div class="vfx-hex-sigil"></div>');
    elements.push('<div class="vfx-ring vfx-ring-violet"></div>');
  }
  if (vfxList.includes('status_bleed')) {
    elements.push('<div class="vfx-bleed-burst"></div>');
  }
  if (vfxList.includes('status_poison')) {
    elements.push('<div class="vfx-poison-cloud"></div>');
  }
  if (vfxList.includes('heal_ember')) {
    elements.push('<div class="vfx-heal-ember"></div>');
  }
  if (vfxList.includes('riposte_counter')) {
    elements.push('<div class="vfx-slash vfx-slash-riposte"></div>');
    elements.push('<div class="vfx-ring vfx-ring-cyan"></div>');
  }
  if (vfxList.includes('player_hurt')) {
    elements.push('<div class="vfx-player-hurt-flash"></div>');
  }

  // Efectos especiales únicos por carta (v0.6.1)
  if (vfxList.includes('card_fx_strike')) {
    elements.push('<div class="vfx-sig vfx-sig-strike"></div>');
  }
  if (vfxList.includes('card_fx_twin_slash')) {
    elements.push('<div class="vfx-sig vfx-sig-twin"><i></i><b></b></div>');
  }
  if (vfxList.includes('card_fx_pierce_thrust')) {
    elements.push('<div class="vfx-sig vfx-sig-pierce"><i></i><b></b></div>');
  }
  if (vfxList.includes('card_fx_savage_cleave')) {
    elements.push('<div class="vfx-sig vfx-sig-cleave"><i></i><b></b></div>');
  }
  if (vfxList.includes('card_fx_venom_fang')) {
    elements.push('<div class="vfx-sig vfx-sig-venom"><i></i><b></b></div>');
  }
  if (vfxList.includes('card_fx_execution_edge')) {
    elements.push('<div class="vfx-sig vfx-sig-execution"><i></i><b></b></div>');
  }
  if (vfxList.includes('card_fx_shadow_ambush')) {
    elements.push('<div class="vfx-sig vfx-sig-shadow"><i></i><b></b><s></s></div>');
  }
  if (vfxList.includes('card_fx_iron_guard')) {
    elements.push('<div class="vfx-sig vfx-sig-guard"></div>');
  }
  if (vfxList.includes('card_fx_bastion_wall')) {
    elements.push('<div class="vfx-sig vfx-sig-bastion"><i></i><b></b></div>');
  }
  if (vfxList.includes('card_fx_riposte_stance')) {
    elements.push('<div class="vfx-sig vfx-sig-riposte"></div>');
  }
  if (vfxList.includes('card_fx_evasive_veil')) {
    elements.push('<div class="vfx-sig vfx-sig-veil"></div>');
  }
  if (vfxList.includes('card_fx_battle_fury')) {
    elements.push('<div class="vfx-sig vfx-sig-fury"></div>');
  }
  if (vfxList.includes('card_fx_hex_weakness')) {
    elements.push('<div class="vfx-sig vfx-sig-hex"></div>');
  }
  if (vfxList.includes('card_fx_spark_surge')) {
    elements.push('<div class="vfx-sig vfx-sig-spark"></div>');
  }
  if (vfxList.includes('card_fx_blood_pact')) {
    elements.push('<div class="vfx-sig vfx-sig-blood"></div>');
  }
  return elements.join('');
}

function buildComboArenaOverlayHtml(vfxList) {
  if (!Array.isArray(vfxList)) return '';
  let tier = 0;
  for (const t of [5, 4, 3, 2]) {
    if (vfxList.includes(`combo_tier_${t}`)) {
      tier = t;
      break;
    }
  }
  if (tier < 2) return '';
  const owner = vfxList.includes('combo_owner_enemy') ? 'enemy' : 'player';
  const parts = [
    `<div class="combo-frame-surge tier-${tier} owner-${owner}"></div>`,
    `<div class="combo-electric-ring tier-${tier} owner-${owner}"></div>`,
  ];
  if (tier >= 3) {
    parts.push(`<div class="combo-lightning-flash tier-${tier} owner-${owner}"></div>`);
    parts.push(`
      <svg class="combo-bolt bolt-a tier-${tier} owner-${owner}" viewBox="0 0 100 100" preserveAspectRatio="none" shape-rendering="crispEdges">
        <polyline class="bolt-glow" points="16,4 34,26 26,30 48,54 39,58 64,88" />
        <polyline class="bolt-core" points="16,4 34,26 26,30 48,54 39,58 64,88" />
      </svg>
    `);
  }
  if (tier >= 4) {
    parts.push(`
      <svg class="combo-bolt bolt-b tier-${tier} owner-${owner}" viewBox="0 0 100 100" preserveAspectRatio="none" shape-rendering="crispEdges">
        <polyline class="bolt-glow" points="84,6 64,29 73,34 51,57 60,62 35,90" />
        <polyline class="bolt-core" points="84,6 64,29 73,34 51,57 60,62 35,90" />
      </svg>
    `);
  }
  if (tier >= 5) {
    parts.push(`
      <svg class="combo-bolt bolt-c tier-${tier} owner-${owner}" viewBox="0 0 100 100" preserveAspectRatio="none" shape-rendering="crispEdges">
        <polyline class="bolt-glow" points="50,2 44,24 55,28 46,52 57,56 49,94" />
        <polyline class="bolt-core" points="50,2 44,24 55,28 46,52 57,56 49,94" />
      </svg>
    `);
    parts.push(`<div class="combo-storm-banner owner-${owner}">¡SOBRECARGA!</div>`);
  }
  return `<div class="combo-screen-overlay" aria-hidden="true">${parts.join('')}</div>`;
}

function buildArenaVfxHtml(vfxList) {
  const elements = [];
  if (Array.isArray(vfxList)) {
    for (const theme of ['ember', 'crimson', 'iron', 'mire']) {
      if (vfxList.includes(`field_wave_${theme}`)) {
        elements.push(`<div class="arena-field-wave theme-${theme}"></div>`);
      }
    }
    if (vfxList.includes('cast_attack')) elements.push('<div class="arena-cast-flash cast-attack"></div>');
    if (vfxList.includes('cast_defense')) elements.push('<div class="arena-cast-flash cast-defense"></div>');
    if (vfxList.includes('cast_tactic')) elements.push('<div class="arena-cast-flash cast-tactic"></div>');
    const atkFx = vfxList.find((v) => v.startsWith('arena_fx_'));
    if (atkFx && vfxList.includes('cast_attack')) {
      const fxKey = atkFx.replace('arena_fx_', '');
      const dir = vfxList.includes('arena_dir_enemy') ? 'from-enemy' : 'from-player';
      elements.push(`<div class="arena-attack-streak ${dir} fx-${fxKey}"></div>`);
    }
  }
  return elements.join('');
}

function getPortraitStatusClasses(entity) {
  if (!entity) return '';
  const st = entity.statuses || {};
  const bf = entity.buffs || {};
  const classes = [];
  if ((entity.shield || 0) > 0) classes.push('has-fx-shield');
  if ((st.poisonTurns || 0) > 0) classes.push('has-fx-poison');
  if ((st.bleedTurns || 0) > 0) classes.push('has-fx-bleed');
  if ((bf.furyTurns || 0) > 0) classes.push('has-fx-fury');
  if ((entity.riposte || 0) > 0) classes.push('has-fx-riposte');
  if ((st.vulnTurns || 0) > 0) classes.push('has-fx-vuln');
  if ((st.weakTurns || 0) > 0) classes.push('has-fx-weak');
  return classes.join(' ');
}

function buildPortraitStatusFxHtml(entity) {
  if (!entity) return '';
  const st = entity.statuses || {};
  const bf = entity.buffs || {};
  const layers = [];

  if ((entity.shield || 0) > 0) {
    layers.push('<div class="portrait-fx portrait-fx-shield"></div>');
  }
  if ((st.poisonTurns || 0) > 0) {
    const bubbles = [12, 32, 68, 86]
      .map((x, idx) => `<i class="fx-bubble" style="--fx-x:${x}%; --fx-delay:${idx * 0.42}s;"></i>`)
      .join('');
    layers.push(`<div class="portrait-fx portrait-fx-poison">${bubbles}</div>`);
  }
  if ((st.bleedTurns || 0) > 0) {
    const drops = [14, 34, 72, 88]
      .map((x, idx) => `<i class="fx-drop" style="--fx-x:${x}%; --fx-delay:${idx * 0.38}s;"></i>`)
      .join('');
    layers.push(`<div class="portrait-fx portrait-fx-bleed">${drops}</div>`);
  }
  if ((bf.furyTurns || 0) > 0) {
    const embers = [10, 26, 50, 74, 90]
      .map((x, idx) => `<i class="fx-ember" style="--fx-x:${x}%; --fx-delay:${idx * 0.3}s;"></i>`)
      .join('');
    layers.push(`<div class="portrait-fx portrait-fx-fury">${embers}</div>`);
  }
  if ((entity.riposte || 0) > 0) {
    layers.push('<div class="portrait-fx portrait-fx-riposte"><i class="fx-glint"></i></div>');
  }
  if ((st.vulnTurns || 0) > 0) {
    layers.push('<div class="portrait-fx portrait-fx-vuln"></div>');
  }
  if ((st.weakTurns || 0) > 0) {
    layers.push('<div class="portrait-fx portrait-fx-weak"></div>');
  }
  return layers.join('');
}

function buildCombatantOrbsHtml(entity, isHero, hpPct, vfxList = [], animClass = '') {
  const isLowHp = hpPct <= 30;
  const isHit = animClass === 'anim-hit' || animClass === 'anim-crit';
  const shieldActive = (entity.shield || 0) > 0;
  const shieldBreaking = Array.isArray(vfxList) && vfxList.includes('shield_break');
  const armorFortified =
    (entity.armor || 0) >= 3 || (Array.isArray(vfxList) && vfxList.includes('armor_fortify'));

  return `
    <div class="combat-vitals-dock ${isHero ? 'hero-side' : 'enemy-side'}">
      <div class="vital-hp-bar-wrap ${isHero ? 'is-hero' : 'is-enemy'} ${isLowHp ? 'is-low' : ''} ${isHit ? 'is-hit' : ''}" title="Vida ${entity.hp} / ${entity.maxHp}">
        <span class="vital-hp-icon">${iconImgHtml('heart')}</span>
        <div class="vital-hp-track">
          <div class="vital-hp-fill" style="width:${hpPct}%"></div>
          <span class="vital-hp-text">HP <strong>${entity.hp}</strong><small>/${entity.maxHp}</small></span>
        </div>
      </div>

      <div class="vital-def-row">
        <div class="vital-crest crest-shield ${shieldActive ? 'is-active' : ''} ${shieldBreaking ? 'is-breaking' : ''}" title="Escudo ${entity.shield}">
          ${iconImgHtml('shield')}
          <div class="vital-crest-meta">
            <span class="vital-crest-val">${entity.shield}</span>
            <span class="vital-crest-label">ESCUDO</span>
          </div>
        </div>
        <div class="vital-crest crest-armor ${armorFortified ? 'is-fortified' : ''}" title="Armadura ${entity.armor}">
          ${iconImgHtml('armor_heavy')}
          <div class="vital-crest-meta">
            <span class="vital-crest-val">${entity.armor}</span>
            <span class="vital-crest-label">ARMADURA</span>
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildCombatantCardHtml({
  entity,
  portrait,
  titleLine,
  hpPct,
  isHero,
  animClass,
  popups,
  vfxList,
  chips,
  subNote = '',
}) {
  const statusFxClasses = getPortraitStatusClasses(entity);
  return `
    <div class="card-combatant-card panel ${isHero ? 'hero-side' : 'enemy-side'}">
      ${buildCombatantOrbsHtml(entity, isHero, hpPct, vfxList, animClass)}
      <div class="card-portrait-box full-face ${animClass} ${statusFxClasses}">
        <div class="enemy-float-layer" aria-hidden="true">
          ${popups
            .map((p, idx) => `<span class="float-text ${p.kind}" style="animation-delay:${idx * 90}ms">${p.text}</span>`)
            .join('')}
        </div>
        <div class="combat-vfx-layer" aria-hidden="true">
          ${buildTargetVfxHtml(vfxList)}
        </div>
        <img src="${portrait}" alt="${entity.name}" class="card-combatant-portrait">
        <div class="portrait-status-fx-layer" aria-hidden="true">${buildPortraitStatusFxHtml(entity)}</div>
        <div class="card-portrait-overlay">
          <div class="card-portrait-name">${titleLine}</div>
          ${
            chips.length > 0
              ? `<div class="status-chips portrait-chips">${chips
                  .map((b) => `<span class="status-chip ${b.tone}">${b.label}</span>`)
                  .join('')}</div>`
              : subNote
                ? `<div class="card-portrait-sub">${subNote}</div>`
                : ''
          }
        </div>
      </div>
    </div>
  `;
}

function buildEnemyHandFanHtml(enemy, isFreshRefill, isEnemyTurn) {
  const count = Math.max(0, enemy?.handCount ?? 5);
  const step = count <= 4 ? 7.5 : 5.5;
  return `
    <div class="enemy-hand-dock" aria-label="Cartas del rival: ${count}">
      <div class="enemy-card-fan">
        ${Array.from({ length: count }, (_, i) => {
          const offset = i - (count - 1) / 2;
          const angle = (offset * step).toFixed(2);
          const fanY = Math.round(offset * offset * 2.1);
          return `
            <div
              class="enemy-fan-card ${isFreshRefill ? 'anim-enemy-deal' : ''}"
              style="--efan-angle:${angle}deg; --efan-y:${fanY}px; --edeal-delay:${i * 55}ms;"
              aria-hidden="true"
            >
              <img class="enemy-fan-logo" src="assets/logo-emblem.jpg" alt="" draggable="false">
            </div>
          `;
        }).join('')}
      </div>
      <div class="enemy-hand-count ${isEnemyTurn ? 'is-enemy-turn' : ''}">
        <span>MANO RIVAL: ${count}</span>
        <span class="enemy-energy-chip">⚡ ${enemy?.energy ?? 0}/${enemy?.maxEnergy ?? 3}</span>
        ${isFreshRefill ? '<span class="enemy-refill-tag">ROBA</span>' : ''}
      </div>
    </div>
  `;
}

function buildTableCardHtml(tc, field, isFreshTablePlay) {
  if (!tc) {
    return `<div class="card-open-hint">TERRENO: ${field.name.toUpperCase()}</div>`;
  }
  const actorPrefix = tc.owner === 'enemy' ? `${tc.actorName.toUpperCase()} JUGÓ` : 'JUGASTE';
  const launchX = tc.owner === 'player' ? Math.round((tc.sourceSlotOffset || 0) * 170) : 0;
  const animClass = isFreshTablePlay
    ? tc.owner === 'enemy'
      ? 'anim-launch-enemy'
      : 'anim-launch-player'
    : '';
  const comboTier =
    tc.comboTier ||
    ((tc.comboCount || 0) >= 5 ? 5 : (tc.comboCount || 0) >= 2 ? tc.comboCount : 0);
  const comboParts = [];
  if ((tc.comboCount || 0) >= 5) comboParts.push(`¡SOBRECARGA ×${tc.comboCount}!`);
  else if ((tc.comboCount || 0) >= 2) comboParts.push(`COMBO ×${tc.comboCount}`);
  if (tc.synergyTag && tc.synergyTag !== '¡COMBO ÉPICO!') comboParts.push(tc.synergyTag);
  else if (tc.synergyTag && tc.comboCount < 5) comboParts.push(tc.synergyTag);
  const frontGlowClass = comboTier >= 2 ? `combo-glow-tier-${comboTier}` : '';
  const sparksHtml = isFreshTablePlay
    ? `<div class="table-launch-sparks type-${tc.type}" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => {
        const angle = i * 36;
        const dist = 62 + (i % 3) * 18;
        return `<i style="--tspark-a:${angle}deg;--tspark-d:${dist}px;--tspark-delay:${(i % 3) * 35}ms;"></i>`;
      }).join('')}</div>`
    : '';
  return `
    <div class="table-card-stage-3d" style="--launch-x:${launchX}px;">
      ${isFreshTablePlay ? `<div class="table-impact-ring ring-a type-${tc.type}" aria-hidden="true"></div><div class="table-impact-ring ring-b type-${tc.type}" aria-hidden="true"></div>${sparksHtml}` : ''}
      <div class="table-card-shadow ${isFreshTablePlay ? 'is-impact' : ''}" aria-hidden="true"></div>
      <div class="table-played-card-3d from-${tc.owner} card-type-${tc.type} ${animClass}">
        <div class="table-card-face table-card-front from-${tc.owner} card-type-${tc.type} ${frontGlowClass}">
          <div class="table-card-ribbon">${actorPrefix} · ${tc.typeLabel}</div>
          <div class="table-card-art">
            ${tc.art ? `<img class="table-card-art-img" src="${tc.art}" alt="${tc.name}">` : `<div class="table-card-icon">${iconImgHtml(tc.icon || 'sword')}</div>`}
          </div>
          <div class="table-card-name">${tc.name.toUpperCase()}</div>
          <div class="table-card-outcome">${tc.outcome}</div>
        </div>
        <div class="table-card-face table-card-back" aria-hidden="true">
          <div class="table-card-back-frame">
            <img class="table-card-back-logo" src="assets/logo-emblem.jpg" alt="" draggable="false">
            <div class="table-card-back-brand">DARK ADRE</div>
          </div>
        </div>
      </div>
      ${
        comboParts.length > 0
          ? `<div class="table-combo-badge from-${tc.owner} tier-${comboTier} ${isFreshTablePlay ? 'anim-combo-pop' : ''}">${comboParts.join(' · ')}</div>`
          : ''
      }
    </div>
  `;
}

function buildAmbientFieldHtml(theme) {
  if (theme === 'ember') {
    return Array.from({ length: 6 }, (_, i) => `<i class="field-mote mote-ember" style="--mote-x:${12 + i * 15}%; --mote-delay:${i * 0.45}s;"></i>`).join('');
  }
  if (theme === 'crimson') {
    return Array.from({ length: 4 }, (_, i) => `<i class="field-mote mote-crimson" style="--mote-x:${15 + i * 22}%; --mote-delay:${i * 0.65}s;"></i>`).join('');
  }
  if (theme === 'iron') {
    return Array.from({ length: 4 }, (_, i) => `<i class="field-mote mote-iron" style="--mote-x:${18 + i * 20}%; --mote-delay:${i * 0.55}s;"></i>`).join('');
  }
  if (theme === 'mire') {
    return Array.from({ length: 6 }, (_, i) => `<i class="field-mote mote-mire" style="--mote-x:${10 + i * 16}%; --mote-delay:${i * 0.5}s;"></i>`).join('');
  }
  return '';
}

function summarizeCardListComposition(cardIds) {
  const counts = { attack: 0, defense: 0, tactic: 0, field: 0 };
  for (const cardId of cardIds) {
    const card = getCardData(cardId);
    if (card && counts[card.type] !== undefined) {
      counts[card.type] += 1;
    }
  }
  return { total: cardIds.length, counts, list: cardIds };
}

function summarizeDeckComposition(meta, classId) {
  const deck = getActiveDeck(meta, classId);
  const summary = summarizeCardListComposition(deck);
  return { total: summary.total, counts: summary.counts, deck };
}

export function renderCardLobbyView(
  container,
  meta,
  { selectedClassId, selectedGender, heroName, tavernNotice, lobbyTab = 'deck', gold: overrideGold },
  handlers
) {
  const variant = getClassVariant(selectedClassId, selectedGender);
  const displayName = (heroName || '').trim() || variant.defaultName;
  const gold = overrideGold !== undefined ? overrideGold : meta.gold || 0;
  const deckInfo = summarizeDeckComposition(meta, selectedClassId);
  const catalogIds = getCardCatalogIds();
  const artStats = getCardIllustrationStats();
  const isCatalog = lobbyTab === 'catalog';
  const activeList = isCatalog ? catalogIds : deckInfo.deck;
  const activeSummary = isCatalog ? summarizeCardListComposition(catalogIds) : deckInfo;

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";
  container.innerHTML = `
    <div class="card-lobby-layout card-lobby-minimal">
      <div class="card-lobby-header">
        <h2 class="charselect-title" style="margin:0;">MESA DE CARTAS</h2>
        <div class="card-lobby-header-right">
          <span class="tavern-pill gold">${iconImgHtml('gold')}<span>${gold}</span></span>
          <button id="card-lobby-back-btn" class="retro-btn" type="button">VOLVER</button>
        </div>
      </div>

      ${tavernNotice ? `<div class="tavern-toast">${tavernNotice}</div>` : ''}

      <div class="card-lobby-grid">
        <div class="card-lobby-opponents">
          ${CARD_OPPONENT_ORDER.map((oppId) => {
            const opp = CARD_OPPONENTS[oppId];
            const canAfford = gold >= (opp.betGold || 0);
            const betLabel = opp.betGold > 0 ? `APOSTAR ${opp.betGold} ORO` : 'JUGAR GRATIS';
            return `
              <div class="card-opp-card panel compact">
                <img src="${opp.portrait}" alt="${opp.name}" class="card-opp-portrait">
                <div class="card-opp-meta">
                  <div class="card-opp-title">${opp.title.toUpperCase()}</div>
                  <div class="card-opp-name">${opp.name}</div>
                  <div class="card-opp-stats">HP ${opp.hp} · ARM ${opp.armor} · +${opp.rewardGold} Oro</div>
                </div>
                <button
                  type="button"
                  class="retro-btn ${opp.betGold === 0 || canAfford ? 'primary' : ''} card-opp-play-btn"
                  data-card-opponent="${opp.id}"
                  ${canAfford ? '' : 'disabled title="Necesitas más Oro para apostar"'}
                >
                  ${canAfford ? betLabel : `FALTAN ${opp.betGold - gold}`}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="card-lobby-deck panel">
          <div class="card-lobby-tabs-row">
            <div class="card-lobby-tabs" role="tablist">
              <button
                type="button"
                class="card-lobby-tab ${!isCatalog ? 'active' : ''}"
                data-card-lobby-tab="deck"
                role="tab"
                aria-selected="${!isCatalog}"
              >
                MI MAZO (${deckInfo.total})
              </button>
              <button
                type="button"
                class="card-lobby-tab ${isCatalog ? 'active' : ''}"
                data-card-lobby-tab="catalog"
                role="tab"
                aria-selected="${isCatalog}"
              >
                CATÁLOGO (${catalogIds.length})
              </button>
            </div>
            <button id="card-lobby-edit-deck-btn" class="retro-btn" type="button" style="padding:4px 10px;font-size:8px;">EDITAR MAZO</button>
          </div>
          <div class="card-deck-summary-chips">
            <span class="status-chip bleed">ATQ: ${activeSummary.counts.attack}</span>
            <span class="status-chip buff">DEF: ${activeSummary.counts.defense}</span>
            <span class="status-chip vuln">TÁC: ${activeSummary.counts.tactic}</span>
            <span class="status-chip heal">CAM: ${activeSummary.counts.field}</span>
          </div>
          <div class="card-deck-list">
            ${activeList
              .map((cardId, idx) => {
                const c = getCardData(cardId);
                if (!c) return '';
                return `
                  <button
                    type="button"
                    class="card-deck-mini type-${c.type} ${c.art ? 'has-art' : 'is-pending-art'}"
                    data-inspect-card="${c.id}"
                    data-inspect-card-idx="${idx}"
                    title="Abrir ${c.name} en el visor 3D"
                  >
                    <span class="card-mini-cost">${c.cost}⚡</span>
                    ${c.art ? `<img class="card-mini-thumb" src="${c.art}" alt="${c.name}">` : iconImgHtml(c.icon)}
                    <span class="card-mini-name">${c.name}</span>
                    <span class="card-mini-type">${c.typeLabel}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#card-lobby-back-btn')?.addEventListener('click', () => {
    handlers.onExitToHub?.();
  });

  container.querySelector('#card-lobby-edit-deck-btn')?.addEventListener('click', () => {
    handlers.onOpenDeckBuilder?.();
  });

  container.querySelectorAll('[data-card-opponent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onStartDuel?.(btn.dataset.cardOpponent);
    });
  });

  container.querySelectorAll('[data-card-lobby-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onChangeLobbyTab?.(btn.dataset.cardLobbyTab);
    });
  });

  container.querySelectorAll('[data-inspect-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onInspectCard?.({
        list: activeList,
        index: Number(btn.dataset.inspectCardIdx || 0),
      });
    });
  });
}

function buildCardInspectorPills(card, fieldInfo) {
  const pills = [];
  if (card.type === 'attack') {
    const hitsLabel = (card.hits || 1) > 1 ? ` ×${card.hits}` : '';
    pills.push(`${card.baseDamage}${hitsLabel} DAÑO`);
    if (card.pierceShield) pills.push('IGNORA ESCUDO/ARM');
    if (card.pierceShieldPct) pills.push('PERFORA 50%');
    if (card.critBonus) pills.push(`+${card.critBonus}% CRÍT`);
    if (card.applyStatus) {
      const label = card.applyStatus.type === 'bleed' ? 'SANGRADO' : 'VENENO';
      pills.push(`${label} -${card.applyStatus.dmg} (${card.applyStatus.turns}T)`);
    }
  } else if (card.type === 'defense') {
    if (card.shield) pills.push(`+${card.shield} ESCUDO`);
    if (card.gainArmor) pills.push(`+${card.gainArmor} ARMADURA`);
    if (card.riposte) pills.push(`RÉPLICA ${card.riposte}`);
  } else if (card.type === 'tactic') {
    if (card.gainFury) pills.push(`FURIA +${card.gainFury}%`);
    if (card.gainEnergy) pills.push(`+${card.gainEnergy}⚡ ENERGÍA`);
    if (card.enemyWeakTurns) pills.push(`DEBILITA ${card.enemyWeakTurns}T`);
    if (card.enemyVulnTurns) pills.push(`VULNERABLE ${card.enemyVulnTurns}T`);
    if (card.selfDamage) pills.push(`COSTE -${card.selfDamage} HP`);
  } else if (card.type === 'field' && fieldInfo) {
    pills.push(`DURACIÓN ${card.fieldTurns || 3} TURNOS`);
  }
  if (card.draw) pills.push(`ROBA ${card.draw}`);
  return pills;
}

function attachCard3DController(sceneEl, rigEl) {
  let baseRotX = 0;
  let baseRotY = 0;
  let hoverX = 0;
  let hoverY = 0;
  let isDragging = false;
  let startClientX = 0;
  let startClientY = 0;
  let dragStartRotX = 0;
  let dragStartRotY = 0;

  const clampX = (deg) => Math.max(-65, Math.min(65, deg));

  const renderTransform = (sheenOpacity = 0.28) => {
    const rx = clampX(baseRotX + hoverX);
    const ry = baseRotY + hoverY;
    rigEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    sceneEl.style.setProperty('--sheen-opacity', String(sheenOpacity));
  };

  const updateSheenFromCoords = (nx, ny, opacity = 0.9) => {
    const sx = Math.max(8, Math.min(92, Math.round(50 + nx * 38)));
    const sy = Math.max(8, Math.min(92, Math.round(45 + ny * 38)));
    sceneEl.style.setProperty('--sheen-x', `${sx}%`);
    sceneEl.style.setProperty('--sheen-y', `${sy}%`);
    renderTransform(opacity);
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    isDragging = true;
    hoverX = 0;
    hoverY = 0;
    startClientX = e.clientX;
    startClientY = e.clientY;
    dragStartRotX = baseRotX;
    dragStartRotY = baseRotY;
    sceneEl.classList.add('is-dragging');
    sceneEl.setPointerCapture?.(e.pointerId);
    renderTransform(0.9);
  };

  const onPointerMove = (e) => {
    const rect = sceneEl.getBoundingClientRect();
    const nx = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * 2 - 1 : 0;
    const ny = rect.height > 0 ? ((e.clientY - rect.top) / rect.height) * 2 - 1 : 0;
    if (isDragging) {
      const dx = e.clientX - startClientX;
      const dy = e.clientY - startClientY;
      baseRotY = dragStartRotY + dx * 0.65;
      baseRotX = clampX(dragStartRotX - dy * 0.45);
      updateSheenFromCoords(Math.sin((baseRotY * Math.PI) / 180), Math.sin((baseRotX * Math.PI) / 180), 0.95);
      return;
    }
    hoverX = -ny * 15;
    hoverY = nx * 18;
    updateSheenFromCoords(nx, ny, 0.85);
  };

  const onPointerLeave = () => {
    if (isDragging) return;
    hoverX = 0;
    hoverY = 0;
    sceneEl.style.setProperty('--sheen-x', '50%');
    sceneEl.style.setProperty('--sheen-y', '35%');
    renderTransform(0.28);
  };

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    sceneEl.classList.remove('is-dragging');
    if (e?.pointerId !== undefined) {
      try {
        sceneEl.releasePointerCapture?.(e.pointerId);
      } catch {
        // Ignore capture release errors
      }
    }
    renderTransform(0.42);
  };

  const flip = () => {
    hoverX = 0;
    hoverY = 0;
    baseRotY += 180;
    renderTransform(0.9);
  };

  const reset = () => {
    hoverX = 0;
    hoverY = 0;
    baseRotX = 0;
    baseRotY = 0;
    sceneEl.style.setProperty('--sheen-x', '50%');
    sceneEl.style.setProperty('--sheen-y', '35%');
    renderTransform(0.28);
  };

  const nudge = (deltaX, deltaY) => {
    hoverX = 0;
    hoverY = 0;
    baseRotX = clampX(baseRotX + deltaX);
    baseRotY += deltaY;
    updateSheenFromCoords(Math.sin((baseRotY * Math.PI) / 180), Math.sin((baseRotX * Math.PI) / 180), 0.85);
  };

  sceneEl.addEventListener('pointerdown', onPointerDown);
  sceneEl.addEventListener('pointermove', onPointerMove);
  sceneEl.addEventListener('pointerleave', onPointerLeave);
  sceneEl.addEventListener('pointerup', endDrag);
  sceneEl.addEventListener('pointercancel', endDrag);
  sceneEl.addEventListener('dblclick', flip);

  renderTransform(0.28);

  return {
    flip,
    reset,
    nudge,
    getRotation: () => ({ rotX: baseRotX, rotY: baseRotY }),
  };
}

export function renderCardInspectorModal(
  overlay,
  { list = [], index = 0, sourceLabel = 'CATÁLOGO' },
  handlers = {}
) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const safeIndex = ((index % list.length) + list.length) % list.length;
  const card = getCardData(list[safeIndex]);
  if (!card) return null;

  const fieldInfo = card.fieldId ? getFieldConfig(card.fieldId) : null;
  const pills = buildCardInspectorPills(card, fieldInfo);

  overlay.innerHTML = `
    <div class="card-inspector-shell" role="dialog" aria-modal="true" aria-label="Visor 3D de ${card.name}">
      <div class="card-inspector-topbar">
        <div class="card-inspector-badges">
          <span class="card-inspector-source">${sourceLabel} · CARTA ${safeIndex + 1} / ${list.length}</span>
        </div>
        <button id="card-inspector-close-btn" class="retro-btn" type="button">VOLVER [ESC]</button>
      </div>

      <div class="card-inspector-stage-row">
        <button
          id="card-inspector-prev-btn"
          class="retro-btn card-inspector-nav-btn"
          type="button"
          aria-label="Carta anterior"
          title="Carta anterior (←)"
        >
          ◀
        </button>

        <div class="card-3d-scene" id="card-3d-scene" title="Mueve el cursor o arrastra para girar en 3D · Doble clic para voltear">
          <div class="card-3d-rig" id="card-3d-rig">
            <div class="card-3d-face card-3d-front card-type-${card.type}">
              <div class="card-3d-head">
                <span class="card-cost-orb card-3d-cost">${card.cost}⚡</span>
                <span class="card-3d-type-tag">${card.typeLabel}</span>
                <span class="card-3d-slot-tag">#${String(safeIndex + 1).padStart(2, '0')}</span>
              </div>

              <div class="card-3d-art-window ${card.art ? 'has-art' : 'is-icon-fallback'}">
                ${
                  card.art
                    ? `<img class="card-3d-art-img" src="${card.art}" alt="${card.name}" draggable="false">`
                    : `<div class="card-3d-fallback-box">
                         ${iconImgHtml(card.icon)}
                         <span>ILUSTRACIÓN PENDIENTE</span>
                       </div>`
                }
              </div>

              <div class="card-3d-title">${card.name.toUpperCase()}</div>
              <div class="card-3d-divider" aria-hidden="true"><span>◆</span></div>

              <div class="card-3d-body">
                <p class="card-3d-desc">${card.description}</p>
                ${
                  pills.length
                    ? `<div class="card-3d-pills">${pills.map((p) => `<span class="card-3d-pill">${p}</span>`).join('')}</div>`
                    : ''
                }
                ${
                  fieldInfo
                    ? `<div class="card-3d-field-note">
                         <div class="card-3d-field-buff">+ ${fieldInfo.buffText}</div>
                         <div class="card-3d-field-nerf">- ${fieldInfo.nerfText}</div>
                       </div>`
                    : ''
                }
              </div>

              <div class="card-3d-footer">
                <span>DARK ADRE</span>
                <span>${card.art ? 'EDICIÓN PC-98' : 'BOCETO TÁCTICO'}</span>
              </div>
              <div class="card-3d-sheen" aria-hidden="true"></div>
            </div>

            <div class="card-3d-face card-3d-back">
              <div class="card-3d-back-frame">
                <img class="card-3d-back-logo" src="assets/logo-emblem.jpg" alt="Emblema de Dark Adre" draggable="false">
                <div class="card-3d-back-brand">DARK ADRE</div>
                <div class="card-3d-back-sub">EL ÚLTIMO RESCOLDO · CARTAS TÁCTICAS</div>
              </div>
              <div class="card-3d-sheen" aria-hidden="true"></div>
            </div>

            <div class="card-3d-edge card-3d-edge-left card-type-${card.type}" aria-hidden="true"></div>
            <div class="card-3d-edge card-3d-edge-right card-type-${card.type}" aria-hidden="true"></div>
            <div class="card-3d-edge card-3d-edge-top card-type-${card.type}" aria-hidden="true"></div>
            <div class="card-3d-edge card-3d-edge-bot card-type-${card.type}" aria-hidden="true"></div>
          </div>
          <div class="card-3d-floor-shadow" aria-hidden="true"></div>
        </div>

        <button
          id="card-inspector-next-btn"
          class="retro-btn card-inspector-nav-btn"
          type="button"
          aria-label="Carta siguiente"
          title="Carta siguiente (→)"
        >
          ▶
        </button>
      </div>

      <div class="card-inspector-controls">
        <div class="card-inspector-buttons">
          <button id="card-inspector-flip-btn" class="retro-btn primary" type="button">VOLTEAR 180° [F]</button>
          <button id="card-inspector-reset-btn" class="retro-btn" type="button">CENTRAR [R]</button>
        </div>
        <div class="card-inspector-hint">
          Arrastra para girar 360° · ←/→ Navegar cartas · W/A/S/D Girar 3D · F Voltear · ESC Volver
        </div>
      </div>
    </div>
  `;

  const sceneEl = overlay.querySelector('#card-3d-scene');
  const rigEl = overlay.querySelector('#card-3d-rig');
  const controller = sceneEl && rigEl ? attachCard3DController(sceneEl, rigEl) : null;

  overlay.querySelector('#card-inspector-close-btn')?.addEventListener('click', () => {
    handlers.onClose?.();
  });
  overlay.querySelector('#card-inspector-prev-btn')?.addEventListener('click', () => {
    handlers.onNavigate?.(-1);
  });
  overlay.querySelector('#card-inspector-next-btn')?.addEventListener('click', () => {
    handlers.onNavigate?.(1);
  });
  overlay.querySelector('#card-inspector-flip-btn')?.addEventListener('click', () => {
    handlers.onFlipSound?.();
    controller?.flip();
  });
  overlay.querySelector('#card-inspector-reset-btn')?.addEventListener('click', () => {
    handlers.onFlipSound?.();
    controller?.reset();
  });

  overlay.onclick = (e) => {
    if (e.target === overlay) {
      handlers.onClose?.();
    }
  };

  return controller;
}

function buildCardDynamicText(card, preview) {
  if (card.type === 'attack') {
    const multTag =
      preview.damageTrend === 'buff'
        ? `<strong class="card-val-buff">${preview.damage}</strong>`
        : preview.damageTrend === 'nerf'
          ? `<strong class="card-val-nerf">${preview.damage}</strong>`
          : `<strong>${preview.damage}</strong>`;
    const hitsTxt = (preview.hits || 1) > 1 ? ` ×${preview.hits}` : '';
    const extras = [];
    if (card.pierceShield) extras.push('Perfora Escudo');
    if (card.pierceShieldPct) extras.push('Perf. 50%');
    if (card.applyStatus?.type === 'bleed') extras.push(`Sangrado -${card.applyStatus.dmg}`);
    if (card.applyStatus?.type === 'poison') extras.push(`Veneno -${card.applyStatus.dmg}`);
    if (card.critBonus) extras.push(`+${card.critBonus}% Crít`);
    if (card.draw) extras.push(`Roba ${card.draw}`);
    return `${multTag}${hitsTxt} daño${extras.length ? ` · ${extras.join(' · ')}` : ''}`;
  }
  if (card.type === 'defense') {
    const shieldTag =
      preview.shieldTrend === 'buff'
        ? `<strong class="card-val-buff">+${preview.shield}</strong>`
        : preview.shieldTrend === 'nerf'
          ? `<strong class="card-val-nerf">+${preview.shield}</strong>`
          : `<strong>+${preview.shield}</strong>`;
    const extras = [];
    if (card.gainArmor) extras.push(`+${card.gainArmor} ARM`);
    if (card.riposte) extras.push(`Réplica ${card.riposte}`);
    if (card.draw) extras.push(`Roba ${card.draw}`);
    return `${shieldTag} Escudo${extras.length ? ` · ${extras.join(' · ')}` : ''}`;
  }
  return card.description;
}

export function renderCardDuelView(
  container,
  duel,
  { heroPortrait, heroClassTitle },
  handlers,
  isFreshAction = false
) {
  if (!duel) return;
  const field = getFieldConfig(duel.field?.id);
  const badges = getCardDuelBadges(duel);
  const playerHpPct = Math.max(0, Math.min(100, Math.round((duel.player.hp / Math.max(1, duel.player.maxHp)) * 100)));
  const enemyHpPct = Math.max(0, Math.min(100, Math.round((duel.enemy.hp / Math.max(1, duel.enemy.maxHp)) * 100)));

  const vfxList = isFreshAction ? duel.lastVfx || [] : [];
  const playerVfx = isFreshAction ? duel.lastPlayerVfx || [] : [];
  const enemyVfx = isFreshAction ? duel.lastEnemyVfx || [] : [];
  const arenaVfx = isFreshAction ? duel.lastArenaVfx || [] : [];
  const enemyPopups = isFreshAction ? (duel.lastPopups || []).filter((p) => p.target === 'enemy') : [];
  const playerPopups = isFreshAction ? (duel.lastPopups || []).filter((p) => p.target === 'player') : [];
  const playerAnimClass = isFreshAction && duel.lastPlayerAnim ? `anim-${duel.lastPlayerAnim}` : '';
  const enemyAnimClass = isFreshAction && duel.lastEnemyAnim ? `anim-${duel.lastEnemyAnim}` : '';
  const fieldAnimClass = isFreshAction && vfxList.includes('field_shift') ? 'anim-field-shift' : '';

  const isVictory = duel.status === 'victory';
  const isDefeat = duel.status === 'defeat';
  const isEnemyTurn = duel.turnPhase === 'enemy';
  const isFreshTablePlay =
    isFreshAction && (duel.lastActionType === 'player_play' || duel.lastActionType === 'enemy_play');
  const activeComboTier = isFreshTablePlay ? (duel.lastTableCard?.comboTier || 0) : 0;
  const comboShakeClass = activeComboTier >= 3 ? `anim-combo-shake-${activeComboTier}` : '';
  const playerHandComboTier = !isEnemyTurn
    ? Math.min(5, (duel.playerComboCount || 0) >= 2 ? duel.playerComboCount : 0)
    : 0;
  const handCount = duel.hand.length;
  const fanAngleStep = handCount <= 5 ? 4.8 : handCount <= 6 ? 3.8 : 3.0;
  const freshDrawStart =
    isFreshAction && (duel.lastDrawnCount || 0) > 0
      ? Math.max(0, handCount - duel.lastDrawnCount)
      : handCount;
  const enemyChips = badges.enemy;
  const heroChips =
    badges.player.length > 0
      ? badges.player
      : field.id !== 'neutral'
        ? [{ label: `TERRENO: ${field.name.toUpperCase()}`, tone: 'heal' }]
        : [];
  const enemySubNote = duel.lastOpponentAction ? `Última: ${duel.lastOpponentAction.name}` : '';

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";
  container.innerHTML = `
    <div class="card-duel-layout field-theme-${field.theme} ${fieldAnimClass} ${comboShakeClass}">
      <div class="card-arena-backdrop ${fieldAnimClass}" aria-hidden="true">
        <img class="card-arena-bg-img" src="${field.art || 'assets/tavern-bg.jpg'}" alt="${field.name}">
      </div>
      <div class="field-ambient-layer" aria-hidden="true">${buildAmbientFieldHtml(field.theme)}</div>
      <div class="card-arena-vfx-layer" aria-hidden="true">${isFreshAction ? buildArenaVfxHtml(arenaVfx) : ''}</div>
      ${isFreshAction ? buildComboArenaOverlayHtml(arenaVfx) : ''}

      <div class="card-duel-top">
        <div class="card-duel-title-group">
          <span class="board-class-name">${duel.opponentTitle.toUpperCase()}</span>
          <span class="combat-turn">TURNO ${duel.turn}</span>
        </div>

        <div class="card-field-pill theme-${field.theme}">
          ${iconImgHtml(field.icon)}
          <div class="card-field-pill-text">
            <span class="card-field-name">CAMPO: ${field.name.toUpperCase()}${duel.field.owner === 'world' ? ' (BIOMA)' : duel.field.turnsLeft > 0 ? ` (${duel.field.turnsLeft}T)` : ''}</span>
            <span class="card-field-mods">${field.buffText} · <em>${field.nerfText}</em></span>
          </div>
        </div>

        <button id="card-forfeit-btn" class="retro-btn" type="button">${duel.isWorldCombat ? 'HUIR [ESC]' : 'RETIRARSE [ESC]'}</button>
      </div>

      <div class="card-duel-middle">
        ${buildCombatantCardHtml({
          entity: duel.player,
          portrait: heroPortrait,
          titleLine: `${duel.player.name.toUpperCase()} · ${heroClassTitle.toUpperCase()}`,
          hpPct: playerHpPct,
          isHero: true,
          animClass: playerAnimClass,
          popups: playerPopups,
          vfxList: playerVfx,
          chips: heroChips,
        })}

        <div class="card-open-center">
          <div class="table-arena-mat theme-${field.theme}" aria-hidden="true"></div>
          ${buildEnemyHandFanHtml(duel.enemy, isFreshAction && Boolean(duel.lastEnemyHandRefilled), isEnemyTurn)}
          ${buildTableCardHtml(duel.lastTableCard, field, isFreshTablePlay)}
        </div>

        ${buildCombatantCardHtml({
          entity: duel.enemy,
          portrait: duel.enemy.portrait,
          titleLine: duel.enemy.name.toUpperCase(),
          hpPct: enemyHpPct,
          isHero: false,
          animClass: enemyAnimClass,
          popups: enemyPopups,
          vfxList: enemyVfx,
          chips: enemyChips,
          subNote: enemySubNote,
        })}
      </div>

      <div class="card-duel-controls panel">
        <div class="card-energy-box" aria-label="Energía ${duel.energy} de ${duel.maxEnergy}">
          ${iconImgHtml('energy')}
          <span class="momentum-label">ENERGÍA</span>
          <span class="momentum-pips">
            ${Array.from({ length: Math.max(duel.maxEnergy, duel.energy) }, (_, i) => `<i class="momentum-pip ${i < duel.energy ? 'filled' : ''}"></i>`).join('')}
          </span>
          <span class="momentum-val">${duel.energy}/${duel.maxEnergy} ⚡</span>
        </div>

        <div class="card-piles-info">
          <span class="deck-pile-chip ${isFreshAction && (duel.lastDrawnCount || 0) > 0 ? 'anim-deck-pulse' : ''}">MAZO: <strong>${duel.drawPile.length}</strong></span>
          <span>DESCARTE: <strong>${duel.discardPile.length}</strong></span>
          ${(duel.playerComboCount || 0) >= 2 && !isEnemyTurn ? `<span class="player-combo-pill tier-${playerHandComboTier}">${duel.playerComboCount >= 5 ? `¡SOBRECARGA ×${duel.playerComboCount}!` : `COMBO ×${duel.playerComboCount}`}</span>` : '<span class="muted-text">Atajos: 1–5 Jugar · E Fin Turno</span>'}
        </div>

        ${
          duel.status === 'active'
            ? `<button id="card-end-turn-btn" class="retro-btn ${isEnemyTurn ? '' : 'primary'}" type="button" ${isEnemyTurn ? 'disabled' : ''}>${isEnemyTurn ? 'TURNO RIVAL...' : 'FIN DE TURNO [E]'}</button>`
            : duel.isWorldCombat
              ? `<div class="card-result-actions">
                   <span class="card-result-tag ${isVictory ? 'win' : 'lose'}">
                     ${isVictory ? '¡ENEMIGO DERROTADO!' : 'DERROTA EN COMBATE'}
                   </span>
                   <button id="card-exit-btn" class="retro-btn primary" type="button">${isVictory ? 'RECOGER BOTÍN' : 'CONTINUAR'}</button>
                 </div>`
              : `<div class="card-result-actions">
                   <span class="card-result-tag ${isVictory ? 'win' : 'lose'}">
                     ${isVictory ? `¡VICTORIA! +${duel.rewardGold} ORO · +${duel.rewardKnowledge} CONOC.` : 'DERROTA EN LA MESA'}
                   </span>
                   <button id="card-rematch-btn" class="retro-btn primary" type="button">JUGAR OTRA VEZ</button>
                   <button id="card-exit-btn" class="retro-btn" type="button">VOLVER A LA MESA</button>
                 </div>`
        }
      </div>

      <div class="card-hand-stage">
        <div class="card-hand-row card-fan ${duel.status !== 'active' ? 'is-finished' : ''} ${playerHandComboTier >= 2 ? `combo-charged-tier-${playerHandComboTier}` : ''}">
          ${
            handCount === 0
              ? isEnemyTurn
                ? '<div class="card-hand-empty muted-text">El rival está ejecutando su jugada táctica...</div>'
                : '<div class="card-hand-empty muted-text">Sin cartas en mano. Pulsa FIN DE TURNO [E] para robar 5 nuevas.</div>'
              : duel.hand
                  .map((cardId, idx) => {
                    const preview = getEffectiveCardPreview(duel, cardId);
                    if (!preview) return '';
                    const { card, playable } = preview;
                    const hotkey = idx < 5 ? `[${idx + 1}]` : '';
                    const offset = idx - (handCount - 1) / 2;
                    const fanAngle = (offset * fanAngleStep).toFixed(2);
                    const fanY = Math.round(offset * offset * 4.2);
                    const isFreshDealt = idx >= freshDrawStart;
                    const dealDelayStyle = isFreshDealt ? ` --deal-delay:${(idx - freshDrawStart) * 65}ms;` : '';
                    return `
                      <button
                        type="button"
                        class="card-item card-type-${card.type} ${playable ? '' : 'unplayable'} ${isFreshDealt ? 'anim-card-deal' : ''}"
                        data-card-index="${idx}"
                        style="--fan-angle:${fanAngle}deg; --fan-y:${fanY}px; --fan-z:${idx + 2};${dealDelayStyle}"
                        ${playable ? '' : 'disabled'}
                        title="${card.description}"
                      >
                        <div class="card-item-head">
                          <span class="card-cost-orb">${card.cost}⚡</span>
                          <span class="card-type-tag">${card.typeLabel}</span>
                          ${hotkey ? `<span class="card-hotkey">${hotkey}</span>` : ''}
                        </div>
                        <div class="card-item-art-window ${card.art ? 'has-art' : 'is-icon-fallback'}">
                          ${card.art ? `<img class="card-art-img" src="${card.art}" alt="${card.name}">` : `<div class="card-art-fallback-icon">${iconImgHtml(card.icon)}</div>`}
                        </div>
                        <div class="card-item-name">${card.name.toUpperCase()}</div>
                        <div class="card-item-desc">${buildCardDynamicText(card, preview)}</div>
                      </button>
                    `;
                  })
                  .join('')
          }
        </div>
      </div>
    </div>
  `;

  container.querySelector('#card-forfeit-btn')?.addEventListener('click', () => {
    handlers.onForfeitDuel?.();
  });

  container.querySelector('#card-end-turn-btn')?.addEventListener('click', () => {
    handlers.onEndTurn?.();
  });

  container.querySelector('#card-rematch-btn')?.addEventListener('click', () => {
    handlers.onRematch?.();
  });

  container.querySelector('#card-exit-btn')?.addEventListener('click', () => {
    handlers.onExitToLobby?.();
  });

  container.querySelectorAll('[data-card-index]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onPlayCard?.(Number(btn.dataset.cardIndex));
    });
  });
}
