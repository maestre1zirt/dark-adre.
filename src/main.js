import { CLASSES } from './data/classes.js';
import { ITEMS } from './data/items.js';
import { createCombat, performPlayerAction, useCombatPotion } from './engine/combat.js';
import {
  addItem,
  createMetaState,
  createRunState,
  equipFromBackpack,
  isRunNight,
  syncPlayerDerivedStats,
  upgradeClass,
  usePotionOutsideCombat,
} from './engine/state.js';
import { advanceTime, isNight, restAtCampfire, spendEnergy } from './engine/time.js';
import { clearTileEnemy, movePlayer } from './engine/world.js';
import { renderCombatView } from './ui/combatView.js';
import {
  renderInventoryPanel,
  renderPortraitDock,
  renderStatsPanel,
  renderTimelinePanel,
} from './ui/hudView.js';
import { renderMinimap, renderWorldCanvas, screenToTile } from './ui/mapRenderer.js';
import { iconImgHtml } from './ui/sprites.js';
import { renderTavern } from './ui/tavernView.js';

const STORAGE_KEY = 'dark_adre_meta_v1';

function loadMeta() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return createMetaState(raw ? JSON.parse(raw) : null);
  } catch {
    return createMetaState(null);
  }
}

function saveMeta(meta) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota issues
  }
}

const app = {
  screen: 'tavern', // 'tavern' | 'game'
  selectedClassId: 'berserker',
  meta: loadMeta(),
  run: null,
  combatSpeed: 1,
  crtEnabled: true,
  hoverTile: null,
  tick: 0,
};

const dom = {
  crtScreen: document.getElementById('crt-screen'),
  tavernScreen: document.getElementById('tavern-screen'),
  gameScreen: document.getElementById('game-screen'),
  exploreViewport: document.getElementById('explore-viewport'),
  combatViewport: document.getElementById('combat-viewport'),
  worldCanvas: document.getElementById('world-canvas'),
  minimapCanvas: document.getElementById('minimap-canvas'),
  zoneCoords: document.getElementById('zone-coords'),
  stageBanner: document.getElementById('stage-banner'),
  statsPanel: document.getElementById('stats-panel'),
  inventoryPanel: document.getElementById('inventory-panel'),
  timelinePanel: document.getElementById('timeline-panel'),
  portraitDock: document.getElementById('portrait-dock'),
  portraitImg: document.getElementById('reactive-portrait'),
  portraitEmote: document.getElementById('portrait-emote'),
  tooltip: document.getElementById('tooltip'),
  modalOverlay: document.getElementById('modal-overlay'),
  btnCampfire: document.getElementById('btn-campfire'),
  btnRetreat: document.getElementById('btn-retreat'),
  btnCrt: document.getElementById('btn-crt'),
  iconCampfire: document.getElementById('icon-campfire'),
  iconBanner: document.getElementById('icon-banner'),
};

function showTooltip(e, itemId) {
  const item = ITEMS[itemId];
  if (!item) return;
  dom.tooltip.innerHTML = `
    <div class="tooltip-title">${item.name.toUpperCase()}</div>
    <div class="tooltip-body">${item.description}</div>
  `;
  dom.tooltip.classList.remove('hidden');
  moveTooltip(e);
}

function moveTooltip(e) {
  const x = Math.min(window.innerWidth - 250, e.clientX + 14);
  const y = Math.min(window.innerHeight - 100, e.clientY - 12);
  dom.tooltip.style.left = `${x}px`;
  dom.tooltip.style.top = `${y}px`;
}

function hideTooltip() {
  dom.tooltip.classList.add('hidden');
}

function showModal(title, bodyHtml, buttonLabel, onConfirm) {
  dom.modalOverlay.innerHTML = `
    <div class="modal-card">
      <div class="modal-title">${title}</div>
      <div class="modal-body">${bodyHtml}</div>
      <button id="modal-confirm-btn" class="retro-btn primary">${buttonLabel}</button>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');
  document.getElementById('modal-confirm-btn')?.addEventListener('click', () => {
    dom.modalOverlay.classList.add('hidden');
    onConfirm();
  });
}

function returnToTavern() {
  app.screen = 'tavern';
  app.run = null;
  dom.modalOverlay.classList.add('hidden');
  hideTooltip();
  renderAll();
}

function startRun(classId) {
  app.selectedClassId = classId;
  app.meta.runs += 1;
  saveMeta(app.meta);
  app.run = createRunState(app.meta, classId);
  app.screen = 'game';
  dom.modalOverlay.classList.add('hidden');
  renderAll();
}

function applyTimeAndEnergyStep(hours, energyCost) {
  const run = app.run;
  const adv = advanceTime(run.time, hours);
  const spent = spendEnergy(adv.time, energyCost);
  run.time = spent.time;
  run.player.energy = run.time.energy;
  syncPlayerDerivedStats(run.player, spent.exhausted);

  if (adv.expired) {
    run.mode = 'defeat';
    showModal(
      'EL ALBA SE EXTINGUIÓ',
      'Pasaron 10 días y la oscuridad consumió el valle. Regresas a la taberna con el Conocimiento reunido.',
      'VOLVER A LA TABERNA',
      returnToTavern
    );
    return false;
  }
  return true;
}

function handleStepTo(tx, ty) {
  const run = app.run;
  if (!run || run.mode !== 'explore') return;

  const night = isRunNight(run);
  const res = movePlayer(run.world, tx, ty, night);
  if (!res.moved) {
    if (res.reason === 'blocked') {
      run.message = 'Terreno intransitable: rodea los árboles y rocas.';
      renderAll();
    }
    return;
  }

  if (!applyTimeAndEnergyStep(1, 4)) return;

  if (res.chestLoot) {
    run.player.gold += res.chestLoot.gold;
    const added = addItem(run.player, res.chestLoot.itemId);
    const item = ITEMS[res.chestLoot.itemId];
    run.emote = 'happy';
    run.message = `¡Santuario! +${res.chestLoot.gold} oro y ${item.name}${added.added ? '' : ' (inventario lleno)'}.`;
  } else if (res.enteredCampfire) {
    run.emote = 'happy';
    run.message = 'Llegas a una hoguera encendida. Puedes descansar con [R] o el botón HOGUERA.';
  } else {
    run.emote = isNight(run.time.hour) ? 'alert' : 'normal';
    run.message = run.time.energy === 0
      ? '¡Agotada! (-2 ATQ). Descansa en una hoguera o bebe un tónico.'
      : isNight(run.time.hour)
        ? 'Cae la noche: la visión se reduce y los enemigos atacan más fuerte.'
        : 'Avanzas por el valle hacia las Ruinas del Norte.';
  }

  if (res.encounterEnemyId) {
    run.mode = 'combat';
    run.emote = 'alert';
    run.combat = createCombat(run.player, res.encounterEnemyId, isRunNight(run));
  }

  renderAll();
}

function handleCampfireRest() {
  const run = app.run;
  if (!run || run.mode !== 'explore') return;
  const rest = restAtCampfire(run.time, run.player);
  run.time = rest.time;
  run.player.energy = rest.time.energy;
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + rest.hpHealed);
  run.player.shield = rest.shieldRestored;
  syncPlayerDerivedStats(run.player, false);

  if (rest.expired) {
    run.mode = 'defeat';
    showModal(
      'SE ACABÓ EL TIEMPO',
      'Han pasado los 10 días de plazo.',
      'VOLVER A LA TABERNA',
      returnToTavern
    );
    return;
  }

  run.emote = 'happy';
  run.message = `Descansas junto a la hoguera (+${rest.hpHealed} HP, +${rest.energyRestored} Energía, +4h).`;
  renderAll();
}

function handleCombatVictory() {
  const run = app.run;
  const rewards = run.combat.rewards;
  clearTileEnemy(run.world, run.world.playerPos.x, run.world.playerPos.y);
  app.meta.knowledge += rewards.knowledge;
  if (rewards.isBoss) {
    app.meta.victories += 1;
  }
  saveMeta(app.meta);

  let dropHtml = '';
  if (rewards.itemId) {
    const item = ITEMS[rewards.itemId];
    const added = addItem(run.player, rewards.itemId);
    dropHtml = `
      <div class="modal-loot-box">
        ${iconImgHtml(item.icon, 'pixel-icon-lg', item.name)}
        <div style="text-align:left;">
          <div style="color:var(--border-bright);font-size:18px;">${item.name}</div>
          <div style="font-size:16px;">${added.added ? item.description : 'Inventario lleno: no pudiste recogerlo.'}</div>
        </div>
      </div>
    `;
  }

  run.emote = 'happy';
  const title = rewards.isBoss ? '¡RUINAS PURIFICADAS!' : 'VICTORIA';
  const body = `
    <p>+${rewards.gold} Oro · +${rewards.knowledge} Conocimiento${rewards.amuletHeal ? ` · +${rewards.amuletHeal} HP (Amuleto)` : ''}</p>
    ${dropHtml}
    ${rewards.isBoss ? '<p style="color:var(--accent-gold);">Has vencido al Guardián de las Ruinas y conquistado Dark Adre.</p>' : ''}
  `;

  showModal(
    title,
    body,
    rewards.isBoss ? 'VOLVER A LA TABERNA' : 'CONTINUAR',
    () => {
      if (rewards.isBoss) {
        returnToTavern();
      } else {
        run.combat = null;
        run.mode = 'explore';
        run.message = 'Camino despejado. Sigue avanzando hacia las Ruinas.';
        renderAll();
      }
    }
  );
}

function handleCombatAction(actionType) {
  const run = app.run;
  if (!run || run.mode !== 'combat' || !run.combat || run.combat.status !== 'active') return;

  if (actionType === 'potion') {
    const slotIdx = run.player.potions.findIndex((id) => id !== null);
    if (slotIdx === -1) {
      run.combat.log.push('No te quedan pociones en los espacios rápidos.');
      renderAll();
      return;
    }
    const itemId = run.player.potions[slotIdx];
    useCombatPotion(run.combat, run.player, itemId);
    run.player.potions[slotIdx] = null;
    run.time.energy = run.player.energy;
    run.emote = 'happy';
    renderAll();
    return;
  }

  const prevHp = run.player.hp;
  performPlayerAction(run.combat, run.player, actionType);
  run.time.energy = run.player.energy;
  syncPlayerDerivedStats(run.player, run.time.energy === 0);

  if (run.player.hp < prevHp) {
    run.emote = 'hurt';
  } else if (run.combat.lastResult?.playerDidCrit) {
    run.emote = 'happy';
  }

  renderAll();

  if (run.combat.status === 'victory') {
    handleCombatVictory();
  } else if (run.combat.status === 'defeat') {
    run.mode = 'defeat';
    showModal(
      'DERROTA',
      `Caíste ante ${run.combat.enemy.name}. Tu progreso de Conocimiento en la taberna permanece intacto.`,
      'VOLVER A LA TABERNA',
      returnToTavern
    );
  }
}

function renderAll() {
  dom.crtScreen.classList.toggle('crt-enabled', app.crtEnabled);

  if (app.screen === 'tavern') {
    dom.tavernScreen.classList.add('active');
    dom.gameScreen.classList.remove('active');
    renderTavern(dom.tavernScreen, app.meta, app.selectedClassId, {
      onSelectClass: (id) => {
        app.selectedClassId = id;
        renderAll();
      },
      onUpgradeClass: (id) => {
        upgradeClass(app.meta, id);
        saveMeta(app.meta);
        renderAll();
      },
      onStartRun: startRun,
    });
    return;
  }

  dom.tavernScreen.classList.remove('active');
  dom.gameScreen.classList.add('active');

  const run = app.run;
  if (!run) return;
  const night = isRunNight(run);

  dom.zoneCoords.textContent = `${run.world.playerPos.x},${run.world.playerPos.y}`;
  dom.stageBanner.textContent = run.message;

  renderMinimap(dom.minimapCanvas, run.world);
  renderStatsPanel(dom.statsPanel, run.player, night);
  renderInventoryPanel(dom.inventoryPanel, run.player, {
    onClickBackpack: (idx) => {
      const res = equipFromBackpack(run.player, idx, run.time.energy === 0);
      if (res.equipped) {
        run.message = `Equipaste ${ITEMS[res.itemId].name}.`;
        run.emote = 'happy';
        renderAll();
      }
    },
    onClickPotion: (idx) => {
      if (run.mode === 'combat' && run.combat?.status === 'active') {
        const itemId = run.player.potions[idx];
        if (!itemId) return;
        useCombatPotion(run.combat, run.player, itemId);
        run.player.potions[idx] = null;
        run.time.energy = run.player.energy;
        renderAll();
      } else if (run.mode === 'explore') {
        usePotionOutsideCombat(run, idx);
        renderAll();
      }
    },
    onShowTooltip: showTooltip,
    onMoveTooltip: moveTooltip,
    onHideTooltip: hideTooltip,
  });

  renderTimelinePanel(dom.timelinePanel, run.time);
  renderPortraitDock(dom.portraitImg, dom.portraitEmote, dom.portraitDock, run.classId, run.emote);

  dom.btnCampfire.disabled = run.mode !== 'explore';

  if (run.mode === 'combat') {
    dom.exploreViewport.classList.remove('active');
    dom.combatViewport.classList.add('active');
    renderCombatView(dom.combatViewport, run, app.combatSpeed, {
      onSpeedChange: (spd) => {
        app.combatSpeed = spd;
        renderAll();
      },
      onCombatAction: handleCombatAction,
    });
  } else {
    dom.combatViewport.classList.remove('active');
    dom.exploreViewport.classList.add('active');
    renderWorldCanvas(dom.worldCanvas, run.world, night, app.hoverTile, app.tick);
  }
}

// Eventos de mapa y controles
dom.worldCanvas.addEventListener('mousemove', (e) => {
  if (!app.run || app.run.mode !== 'explore') return;
  app.hoverTile = screenToTile(dom.worldCanvas, e.clientX, e.clientY, app.run.world);
  renderWorldCanvas(dom.worldCanvas, app.run.world, isRunNight(app.run), app.hoverTile, app.tick);
});

dom.worldCanvas.addEventListener('mouseleave', () => {
  app.hoverTile = null;
  if (app.run && app.run.mode === 'explore') {
    renderWorldCanvas(dom.worldCanvas, app.run.world, isRunNight(app.run), null, app.tick);
  }
});

dom.worldCanvas.addEventListener('click', (e) => {
  if (!app.run || app.run.mode !== 'explore') return;
  const tile = screenToTile(dom.worldCanvas, e.clientX, e.clientY, app.run.world);
  handleStepTo(tile.x, tile.y);
});

dom.btnCampfire.addEventListener('click', handleCampfireRest);
dom.btnRetreat.addEventListener('click', () => {
  if (!app.run) return;
  returnToTavern();
});
dom.btnCrt.addEventListener('click', () => {
  app.crtEnabled = !app.crtEnabled;
  renderAll();
});

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (key === 'c') {
    app.crtEnabled = !app.crtEnabled;
    renderAll();
    return;
  }

  if (!app.run || app.screen !== 'game') return;

  if (app.run.mode === 'explore') {
    const { x, y } = app.run.world.playerPos;
    if (key === 'w' || key === 'arrowup') handleStepTo(x, y - 1);
    else if (key === 's' || key === 'arrowdown') handleStepTo(x, y + 1);
    else if (key === 'a' || key === 'arrowleft') handleStepTo(x - 1, y);
    else if (key === 'd' || key === 'arrowright') handleStepTo(x + 1, y);
    else if (key === 'r') handleCampfireRest();
  } else if (app.run.mode === 'combat') {
    if (key === '1') handleCombatAction('quick');
    else if (key === '2') handleCombatAction('strong');
    else if (key === '3') handleCombatAction('potion');
    else if (key === '4') handleCombatAction('skill');
  }
});

// Inicializar iconos del rail y animar hoguera suavemente
dom.iconCampfire.innerHTML = iconImgHtml('campfire', 'pixel-icon-lg', 'Hoguera');
dom.iconBanner.innerHTML = iconImgHtml('banner', 'pixel-icon-lg', 'Taberna');

setInterval(() => {
  app.tick = (app.tick + 1) % 2;
  if (app.screen === 'game' && app.run && app.run.mode === 'explore') {
    renderWorldCanvas(dom.worldCanvas, app.run.world, isRunNight(app.run), app.hoverTile, app.tick);
  }
}, 550);

renderAll();
