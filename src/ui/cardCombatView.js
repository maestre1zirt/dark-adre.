import {
  CARD_OPPONENTS,
  CARD_OPPONENT_ORDER,
  getCardData,
  getFieldConfig,
  getStarterDeckForClass,
} from '../data/cards.js';
import { getClassVariant } from '../data/classes.js';
import {
  BASE_MAX_ENERGY,
  getCardDuelBadges,
  getEffectiveCardPreview,
} from '../engine/cardCombat.js';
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
  return elements.join('');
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
  }
  return elements.join('');
}

function buildTableCardHtml(tc, field, isFreshAction) {
  if (!tc) {
    return `<div class="card-open-hint">TERRENO: ${field.name.toUpperCase()}</div>`;
  }
  const actorPrefix = tc.owner === 'enemy' ? `${tc.actorName.toUpperCase()} JUGÓ` : 'JUGASTE';
  return `
    <div class="table-played-card from-${tc.owner} card-type-${tc.type} ${isFreshAction ? 'anim-card-reveal' : ''}">
      <div class="table-card-ribbon">${actorPrefix} · ${tc.typeLabel}</div>
      <div class="table-card-art">
        ${tc.art ? `<img class="table-card-art-img" src="${tc.art}" alt="${tc.name}">` : `<div class="table-card-icon">${iconImgHtml(tc.icon || 'sword')}</div>`}
      </div>
      <div class="table-card-name">${tc.name.toUpperCase()}</div>
      <div class="table-card-outcome">${tc.outcome}</div>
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

function summarizeDeckComposition(classId) {
  const deck = getStarterDeckForClass(classId);
  const counts = { attack: 0, defense: 0, tactic: 0, field: 0 };
  for (const cardId of deck) {
    const card = getCardData(cardId);
    if (card && counts[card.type] !== undefined) {
      counts[card.type] += 1;
    }
  }
  return { total: deck.length, counts, deck };
}

export function renderCardLobbyView(
  container,
  meta,
  { selectedClassId, selectedGender, heroName, tavernNotice },
  handlers
) {
  const variant = getClassVariant(selectedClassId, selectedGender);
  const displayName = (heroName || '').trim() || variant.defaultName;
  const gold = meta.gold || 0;
  const deckInfo = summarizeDeckComposition(selectedClassId);

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";
  container.innerHTML = `
    <div class="card-lobby-layout">
      <div class="card-lobby-header">
        <div>
          <div class="title-version">EL ÚLTIMO RESCOLDO · DUELO TÁCTICO DE CARTAS</div>
          <h2 class="charselect-title">MESA DE CARTAS DE VAREK</h2>
        </div>
        <div class="card-lobby-header-right">
          <div class="tavern-meta-card">
            <span class="tavern-meta-label">ORO</span>
            <span class="tavern-meta-val gold">${iconImgHtml('gold')}<span>${gold}</span></span>
          </div>
          <button id="card-lobby-back-btn" class="retro-btn" type="button">VOLVER A LA TABERNA</button>
        </div>
      </div>

      ${tavernNotice ? `<div class="tavern-notice">${tavernNotice}</div>` : ''}

      <div class="card-lobby-grid">
        <div class="card-lobby-opponents">
          ${CARD_OPPONENT_ORDER.map((oppId) => {
            const opp = CARD_OPPONENTS[oppId];
            const canAfford = gold >= (opp.betGold || 0);
            const betLabel = opp.betGold > 0 ? `APOSTAR ${opp.betGold} ORO` : 'JUGAR GRATIS';
            return `
              <div class="card-opp-card panel">
                <div class="card-opp-top">
                  <img src="${opp.portrait}" alt="${opp.name}" class="card-opp-portrait">
                  <div class="card-opp-meta">
                    <div class="card-opp-title">${opp.title.toUpperCase()}</div>
                    <div class="card-opp-name">${opp.name}</div>
                    <div class="card-opp-stats">HP ${opp.hp} · ARM ${opp.armor} · Premio: ${opp.rewardGold} Oro</div>
                  </div>
                </div>
                <p class="card-opp-desc">${opp.description}</p>
                <button
                  type="button"
                  class="retro-btn ${opp.betGold === 0 || canAfford ? 'primary' : ''}"
                  data-card-opponent="${opp.id}"
                  ${canAfford ? '' : 'disabled title="Necesitas más Oro para apostar"'}
                >
                  ${canAfford ? betLabel : `FALTAN ${opp.betGold - gold} ORO`}
                </button>
              </div>
            `;
          }).join('')}
        </div>

        <div class="card-lobby-deck panel">
          <div class="panel-header">
            <span>MAZO INICIAL · ${displayName.toUpperCase()} (${variant.classTitle.toUpperCase()})</span>
            <span class="muted-text">${deckInfo.total} CARTAS · ${BASE_MAX_ENERGY}⚡/TURNO</span>
          </div>
          <div class="card-deck-summary-chips">
            <span class="status-chip bleed">ATAQUE: ${deckInfo.counts.attack}</span>
            <span class="status-chip buff">DEFENSA: ${deckInfo.counts.defense}</span>
            <span class="status-chip vuln">TÁCTICA: ${deckInfo.counts.tactic}</span>
            <span class="status-chip heal">CAMPO: ${deckInfo.counts.field}</span>
          </div>
          <div class="card-deck-list">
            ${deckInfo.deck
              .map((cardId) => {
                const c = getCardData(cardId);
                if (!c) return '';
                return `
                  <div class="card-deck-mini type-${c.type}">
                    <span class="card-mini-cost">${c.cost}⚡</span>
                    ${c.art ? `<img class="card-mini-thumb" src="${c.art}" alt="${c.name}">` : iconImgHtml(c.icon)}
                    <span class="card-mini-name">${c.name}</span>
                    <span class="card-mini-type">${c.typeLabel}</span>
                  </div>
                `;
              })
              .join('')}
          </div>
          <p class="muted-text" style="font-size:17px;line-height:1.1;">
            Usa teclas 1–5, flechas/mando o mouse. Las cartas de Campo alteran el tablero con bufos y nerfeos globales durante 3 turnos.
          </p>
        </div>
      </div>
    </div>
  `;

  container.querySelector('#card-lobby-back-btn')?.addEventListener('click', () => {
    handlers.onExitToHub?.();
  });

  container.querySelectorAll('[data-card-opponent]').forEach((btn) => {
    btn.addEventListener('click', () => {
      handlers.onStartDuel?.(btn.dataset.cardOpponent);
    });
  });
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
  const handCount = duel.hand.length;
  const fanAngleStep = handCount <= 5 ? 4.8 : handCount <= 6 ? 3.8 : 3.0;

  container.style.backgroundImage = "url('assets/tavern-bg.jpg')";
  container.innerHTML = `
    <div class="card-duel-layout field-theme-${field.theme} ${fieldAnimClass}">
      <div class="card-arena-backdrop ${fieldAnimClass}" aria-hidden="true">
        <img class="card-arena-bg-img" src="${field.art || 'assets/tavern-bg.jpg'}" alt="${field.name}">
      </div>
      <div class="field-ambient-layer" aria-hidden="true">${buildAmbientFieldHtml(field.theme)}</div>
      <div class="card-arena-vfx-layer" aria-hidden="true">${isFreshAction ? buildArenaVfxHtml(arenaVfx) : ''}</div>

      <div class="card-duel-top">
        <div class="card-duel-title-group">
          <span class="board-class-name">${duel.opponentTitle.toUpperCase()}</span>
          <span class="combat-turn">TURNO ${duel.turn}</span>
        </div>

        <div class="card-field-pill theme-${field.theme}">
          ${iconImgHtml(field.icon)}
          <div class="card-field-pill-text">
            <span class="card-field-name">CAMPO: ${field.name.toUpperCase()}${duel.field.turnsLeft > 0 ? ` (${duel.field.turnsLeft}T)` : ''}</span>
            <span class="card-field-mods">${field.buffText} · <em>${field.nerfText}</em></span>
          </div>
        </div>

        <button id="card-forfeit-btn" class="retro-btn" type="button">RETIRARSE [ESC]</button>
      </div>

      <div class="card-duel-middle">
        <div class="card-combatant-card panel hero-side">
          <div class="card-portrait-box ${playerAnimClass}">
            <div class="enemy-float-layer" aria-hidden="true">
              ${playerPopups
                .map((p, idx) => `<span class="float-text ${p.kind}" style="animation-delay:${idx * 90}ms">${p.text}</span>`)
                .join('')}
            </div>
            <div class="combat-vfx-layer" aria-hidden="true">
              ${buildTargetVfxHtml(playerVfx)}
            </div>
            <img src="${heroPortrait}" alt="${duel.player.name}" class="card-combatant-portrait">
            ${duel.player.shield > 0 ? `<span class="card-shield-badge">${iconImgHtml('shield')} ${duel.player.shield}</span>` : ''}
          </div>
          <div class="card-combatant-info">
            <div class="enemy-name">${duel.player.name.toUpperCase()} · ${heroClassTitle.toUpperCase()}</div>
            <div class="enemy-hp-bar">
              <div class="enemy-hp-fill hero-hp" style="width:${playerHpPct}%"></div>
            </div>
            <div class="enemy-stats-grid">
              <div>${iconImgHtml('heart')} HP ${duel.player.hp}/${duel.player.maxHp}</div>
              <div>${iconImgHtml('shield')} ESC ${duel.player.shield}</div>
              <div>${iconImgHtml('armor_heavy')} ARM ${duel.player.armor}</div>
            </div>
            ${
              badges.player.length > 0
                ? `<div class="status-chips enemy-chips">${badges.player
                    .map((b) => `<span class="status-chip ${b.tone}">${b.label}</span>`)
                    .join('')}</div>`
                : field.id !== 'neutral'
                  ? `<div class="status-chips enemy-chips"><span class="status-chip heal">TERRENO: ${field.name.toUpperCase()}</span></div>`
                  : '<div class="muted-text" style="font-size:15px;">Listo para jugar cartas.</div>'
            }
          </div>
        </div>

        <div class="card-open-center">
          ${buildTableCardHtml(duel.lastTableCard, field, isFreshAction)}
        </div>

        <div class="card-combatant-card panel enemy-side">
          <div class="card-portrait-box ${enemyAnimClass}">
            <div class="enemy-float-layer" aria-hidden="true">
              ${enemyPopups
                .map((p, idx) => `<span class="float-text ${p.kind}" style="animation-delay:${idx * 90}ms">${p.text}</span>`)
                .join('')}
            </div>
            <div class="combat-vfx-layer" aria-hidden="true">
              ${buildTargetVfxHtml(enemyVfx)}
            </div>
            <img src="${duel.enemy.portrait}" alt="${duel.enemy.name}" class="card-combatant-portrait">
            ${duel.enemy.shield > 0 ? `<span class="card-shield-badge">${iconImgHtml('shield')} ${duel.enemy.shield}</span>` : ''}
          </div>
          <div class="card-combatant-info">
            <div class="enemy-name">${duel.enemy.name.toUpperCase()}</div>
            <div class="enemy-hp-bar">
              <div class="enemy-hp-fill" style="width:${enemyHpPct}%"></div>
            </div>
            <div class="enemy-stats-grid">
              <div>${iconImgHtml('heart')} HP ${duel.enemy.hp}/${duel.enemy.maxHp}</div>
              <div>${iconImgHtml('shield')} ESC ${duel.enemy.shield}</div>
              <div>${iconImgHtml('armor_heavy')} ARM ${duel.enemy.armor}</div>
            </div>
            ${
              badges.enemy.length > 0
                ? `<div class="status-chips enemy-chips">${badges.enemy
                    .map((b) => `<span class="status-chip ${b.tone}">${b.label}</span>`)
                    .join('')}</div>`
                : duel.lastOpponentAction
                  ? `<div class="muted-text" style="font-size:15px;">Última: ${duel.lastOpponentAction.name}</div>`
                  : '<div class="muted-text" style="font-size:15px;">Mazo rival listo.</div>'
            }
          </div>
        </div>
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
          <span>MAZO: <strong>${duel.drawPile.length}</strong></span>
          <span>DESCARTE: <strong>${duel.discardPile.length}</strong></span>
          <span class="muted-text">Atajos: 1–5 Jugar · E Fin Turno</span>
        </div>

        ${
          duel.status === 'active'
            ? `<button id="card-end-turn-btn" class="retro-btn primary" type="button">FIN DE TURNO [E]</button>`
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
        <div class="card-hand-row card-fan ${duel.status !== 'active' ? 'is-finished' : ''}">
          ${
            handCount === 0
              ? '<div class="card-hand-empty muted-text">Sin cartas en mano. Pulsa FIN DE TURNO [E] para robar 5 nuevas.</div>'
              : duel.hand
                  .map((cardId, idx) => {
                    const preview = getEffectiveCardPreview(duel, cardId);
                    if (!preview) return '';
                    const { card, playable } = preview;
                    const hotkey = idx < 5 ? `[${idx + 1}]` : '';
                    const offset = idx - (handCount - 1) / 2;
                    const fanAngle = (offset * fanAngleStep).toFixed(2);
                    const fanY = Math.round(offset * offset * 4.2);
                    return `
                      <button
                        type="button"
                        class="card-item card-type-${card.type} ${playable ? '' : 'unplayable'}"
                        data-card-index="${idx}"
                        style="--fan-angle:${fanAngle}deg; --fan-y:${fanY}px; --fan-z:${idx + 2};"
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
