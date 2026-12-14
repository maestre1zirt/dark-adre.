import {
  createAudioState,
  resolveTrackForContext,
  setMusicVolume,
  setSfxVolume,
  toggleMusicMode,
  toggleMute,
} from './audio/audioState.js';
import { createSoundEngine } from './audio/soundEngine.js';
import { AREA_KEYS, getAreaConfig } from './data/areas.js';
import { getCardOpponent } from './data/cards.js';
import { getClassVariant, getDefaultHeroName } from './data/classes.js';
import { WORLD_EVENTS, resolveEventChoice } from './data/events.js';
import { TAVERN_SHOP_STOCK, getItemData } from './data/items.js';
import { getInnkeeperIntroLines } from './data/tavernLore.js';
import {
  beginEnemyTurn,
  createCardDuel,
  finishEnemyTurn,
  playCard,
  stepEnemyCardPlay,
} from './engine/cardCombat.js';
import { createCombat, performPlayerAction, useCombatPotion } from './engine/combat.js';
import {
  COMBAT_CORRUPTION_COST,
  advanceCorruption,
  getCorruptionTier,
  purifyCorruption,
  restAtWorldCampfire,
  syncCorruptionMaxSteps,
} from './engine/corruption.js';
import {
  LEGACY_STORAGE_KEYS,
  SLOTS_STORAGE_KEY,
  countSavedSlots,
  createEmptySlots,
  deleteSlot,
  hasAnySavedSlot,
  loadFromSlot,
  parseSlots,
  saveToSlot,
} from './engine/saveSlots.js';
import {
  addItem,
  allocateStatPoint,
  buyShopItem,
  computePlayerStats,
  createInitialInventory,
  createMetaState,
  createRunState,
  discardBackpackItem,
  discardQuickPotion,
  equipFromBackpack,
  extractInventoryFromPlayer,
  grantAreaKey,
  moveInventorySlot,
  movePotionToQuickSlot,
  moveQuickSlotToBackpack,
  sellItemFromInventory,
  sortBackpack,
  syncPlayerDerivedStats,
  unequipItem,
  unlockArea,
  upgradeClass,
  upgradeWeaponInInventory,
  usePotionOutsideCombat,
} from './engine/state.js';
import {
  PURIFY_SHRINE_GOLD_COST,
  PURIFY_SHRINE_STEPS,
  WAYSTONE_TRAVEL_COST,
  activateWatchtower,
  clearTileEnemy,
  createWorld,
  getUnlockedWaystones,
  inspectMinimapTile,
  markCampfireUsed,
  markEventResolved,
  markShrineUsed,
  maybeTriggerFogAmbush,
  movePlayer,
  populateWorldEncounters,
  teleportPlayer,
  unlockWaystone,
} from './engine/world.js';
import { renderCharacterSelect } from './ui/characterSelectView.js';
import { renderCardDuelView, renderCardInspectorModal, renderCardLobbyView } from './ui/cardCombatView.js';
import { renderCombatView } from './ui/combatView.js';
import { createGamepadController } from './input/gamepadController.js';
import {
  renderCorruptionWatchPanel,
  renderInventoryPanel,
  renderPortraitDock,
  renderStatsPanel,
} from './ui/hudView.js';
import { renderMinimap, renderWorldCanvas, screenToMinimapTile, screenToTile } from './ui/mapRenderer.js';
import { buildComparisonHtml, renderInventoryModal } from './ui/inventoryModalView.js';
import {
  findSpatialNavTargetIndex,
  getInitialModalFocusIndex,
  getModalNavDelta,
  getNextModalFocusIndex,
  isModalConfirmKey,
} from './ui/modalKeyboard.js';
import { renderConfirmSlotActionModal, renderSaveSlotsModal } from './ui/saveModalView.js';
import { renderShopModal } from './ui/shopModalView.js';
import { iconImgHtml } from './ui/sprites.js';
import { renderTavern } from './ui/tavernView.js';
import {
  TITLE_MENU_ITEMS,
  moveMenuSelection,
  renderTitleScreen,
} from './ui/titleView.js';

const AUDIO_STORAGE_KEY = 'dark_adre_audio_v1';

function clearLegacyStorage() {
  try {
    for (const key of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage issues
  }
}

function loadSlots() {
  try {
    const raw = localStorage.getItem(SLOTS_STORAGE_KEY);
    return raw ? parseSlots(raw) : createEmptySlots();
  } catch {
    return createEmptySlots();
  }
}

function persistSlots(slots) {
  try {
    localStorage.setItem(SLOTS_STORAGE_KEY, JSON.stringify(slots));
  } catch {
    // Ignore storage quota issues
  }
}

function loadAudio() {
  try {
    const raw = localStorage.getItem(AUDIO_STORAGE_KEY);
    return createAudioState(raw ? JSON.parse(raw) : null);
  } catch {
    return createAudioState(null);
  }
}

function saveAudio(audio) {
  try {
    localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(audio));
  } catch {
    // Ignore storage quota issues
  }
}

clearLegacyStorage();
const initialSlots = loadSlots();

const app = {
  screen: 'title', // 'title' | 'charselect' | 'tavern' | 'game'
  selectedClassId: 'berserker',
  selectedGender: 'female',
  heroName: getDefaultHeroName('berserker', 'female'),
  tavernMode: 'hub', // 'intro' | 'innkeeper_menu' | 'hub' | 'card_lobby' | 'card_duel'
  tavernIntroStep: 0,
  tavernNotice: '',
  cardLobbyTab: 'deck', // 'deck' | 'catalog'
  meta: createMetaState(),
  inventory: createInitialInventory(),
  worlds: {},
  activeAreaId: 1,
  slots: initialSlots,
  activeSlotIndex: null,
  audio: loadAudio(),
  titleIndex: hasAnySavedSlot(initialSlots) ? 0 : 1,
  audioPanelOpen: false,
  modalOpen: false,
  inventoryModalOpen: false,
  inventorySelection: null,
  inventoryStatusMsg: '',
  shopModalOpen: false,
  shopStatusMsg: '',
  cardInspectorOpen: false,
  cardInspectorList: [],
  cardInspectorIndex: 0,
  cardInspectorSource: 'MI MAZO',
  cardInspectorController: null,
  cardInspectorReturnAnchor: null,
  kbdFocus: { scope: null, index: -1, anchor: null },
  run: null,
  cardDuel: null,
  cardOpponentId: 'varek_practice',
  lastRenderedCardSeq: 0,
  enemyTurnTimers: [],
  enemyTurnBusy: false,
  combatSpeed: 1,
  crtEnabled: true,
  hoverTile: null,
  lastRenderedCombatSeq: 0,
  tick: 0,
};

const soundEngine = createSoundEngine(app.audio);

const dom = {
  crtScreen: document.getElementById('crt-screen'),
  titleScreen: document.getElementById('title-screen'),
  charselectScreen: document.getElementById('charselect-screen'),
  tavernScreen: document.getElementById('tavern-screen'),
  gameScreen: document.getElementById('game-screen'),
  exploreViewport: document.getElementById('explore-viewport'),
  combatViewport: document.getElementById('combat-viewport'),
  worldCanvas: document.getElementById('world-canvas'),
  minimapCanvas: document.getElementById('minimap-canvas'),
  zoneAreaLabel: document.getElementById('zone-area-label'),
  zoneCoords: document.getElementById('zone-coords'),
  stageBanner: document.getElementById('stage-banner'),
  statsPanel: document.getElementById('stats-panel'),
  inventoryPanel: document.getElementById('inventory-panel'),
  timelinePanel: document.getElementById('timeline-panel'),
  portraitDock: document.getElementById('portrait-dock'),
  portraitFloatLayer: document.getElementById('portrait-float-layer'),
  portraitImg: document.getElementById('reactive-portrait'),
  portraitEmote: document.getElementById('portrait-emote'),
  tooltip: document.getElementById('tooltip'),
  modalOverlay: document.getElementById('modal-overlay'),
  gamepadBadge: document.getElementById('gamepad-badge'),
  btnCrt: document.getElementById('btn-crt'),
  btnMute: document.getElementById('btn-mute'),
  btnAudio: document.getElementById('btn-audio'),
  audioPopover: document.getElementById('audio-popover'),
  popoverCloseBtn: document.getElementById('popover-close-btn'),
  popoverMuteBtn: document.getElementById('popover-mute-btn'),
  sliderMusic: document.getElementById('slider-music'),
  sliderSfx: document.getElementById('slider-sfx'),
  valMusic: document.getElementById('val-music'),
  valSfx: document.getElementById('val-sfx'),
};

function showTooltip(e, itemId) {
  const item = getItemData(itemId);
  if (!item) return;
  dom.tooltip.innerHTML = `
    <div class="tooltip-title rarity-text-${item.rarityKey}">${item.name.toUpperCase()} · ${item.rarityLabel}</div>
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

function spawnPortraitPopups(popups, combatSpeed) {
  if (!dom.portraitFloatLayer || !Array.isArray(popups) || popups.length === 0) return;
  const animMult = combatSpeed === 2 ? 0.52 : 1;
  dom.portraitFloatLayer.style.setProperty('--anim-mult', String(animMult));

  popups.forEach((p, idx) => {
    const el = document.createElement('span');
    el.className = `float-text ${p.kind}`;
    el.textContent = p.text;
    el.style.animationDelay = `${Math.round(idx * 110 * animMult)}ms`;
    dom.portraitFloatLayer.appendChild(el);
    setTimeout(() => el.remove(), Math.round((920 + idx * 120) * animMult));
  });
}

function closeModal() {
  app.modalOpen = false;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  app.cardInspectorOpen = false;
  app.cardInspectorController = null;
  dom.modalOverlay.onclick = null;
  dom.modalOverlay.classList.add('hidden');
}

function renderCardInspectorOverlay() {
  if (!app.cardInspectorOpen || !app.cardInspectorList.length) return;
  app.cardInspectorController = renderCardInspectorModal(
    dom.modalOverlay,
    {
      list: app.cardInspectorList,
      index: app.cardInspectorIndex,
      sourceLabel: app.cardInspectorSource,
    },
    {
      onClose: () => closeCardInspector(),
      onNavigate: (delta) => stepCardInspector(delta),
      onFlipSound: () => soundEngine.playSfx('ui_click'),
    }
  );
}

function openCardInspector(list, index = 0) {
  if (!Array.isArray(list) || list.length === 0) return;
  const count = list.length;
  app.cardInspectorReturnAnchor = app.kbdFocus.scope === 'tavern' ? app.kbdFocus.anchor : null;
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  app.cardInspectorOpen = true;
  app.cardInspectorList = [...list];
  app.cardInspectorIndex = ((index % count) + count) % count;
  app.cardInspectorSource = app.cardLobbyTab === 'catalog' ? 'CATÁLOGO' : 'MI MAZO';
  dom.modalOverlay.classList.remove('hidden');
  renderCardInspectorOverlay();
  soundEngine.playSfx('ui_click');
}

function stepCardInspector(delta) {
  if (!app.cardInspectorOpen || !app.cardInspectorList.length) return;
  const count = app.cardInspectorList.length;
  app.cardInspectorIndex = (((app.cardInspectorIndex + delta) % count) + count) % count;
  renderCardInspectorOverlay();
  soundEngine.playSfx('ui_click');
}

function closeCardInspector() {
  if (!app.cardInspectorOpen) return;
  const returnAnchor = app.cardInspectorReturnAnchor;
  app.cardInspectorReturnAnchor = null;
  soundEngine.playSfx('ui_click');
  closeModal();
  if (app.screen === 'tavern' && app.tavernMode === 'card_lobby') {
    app.kbdFocus = { scope: 'tavern', index: -1, anchor: returnAnchor };
    syncScopeFocus('tavern', Boolean(returnAnchor));
  }
}

function showModal(title, bodyHtml, buttonLabel, onConfirm) {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  app.cardInspectorOpen = false;
  app.cardInspectorController = null;
  dom.modalOverlay.onclick = null;
  dom.modalOverlay.innerHTML = `
    <div class="modal-card">
      <div class="modal-title">${title}</div>
      <div class="modal-body">${bodyHtml}</div>
      <button id="modal-confirm-btn" class="retro-btn primary">${buttonLabel}</button>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');
  document.getElementById('modal-confirm-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
    onConfirm();
  });
}

function triggerPermadeath(cause = 'corruption', enemyName = '') {
  const hadSavedSlot = app.activeSlotIndex !== null;
  if (hadSavedSlot) {
    app.slots = deleteSlot(app.slots, app.activeSlotIndex);
    persistSlots(app.slots);
  }
  const fallenName = app.heroName;
  app.activeSlotIndex = null;
  app.worlds = {};
  app.activeAreaId = 1;
  app.run = null;
  app.meta = createMetaState();
  app.inventory = createInitialInventory();
  app.inventoryModalOpen = false;
  app.inventorySelection = null;
  app.inventoryStatusMsg = '';
  soundEngine.playSfx('defeat');

  const isCombat = cause === 'combat';
  const title = isCombat ? 'CAÍDO EN COMBATE' : 'DEVORADO POR LA NIEBLA';
  const body = isCombat
    ? `Caíste ante <strong>${enemyName || 'las criaturas del valle'}</strong>. En Dark Adre la muerte es definitiva: <strong>${fallenName}</strong> pereció para siempre${hadSavedSlot ? ' y su registro en el libro se desvaneció en cenizas.' : '.'}`
    : `Tu Reloj de Mano llegó a 0 pasos. La corrupción consumió a <strong>${fallenName}</strong> para siempre${hadSavedSlot ? ' y su registro en el libro se desvaneció en cenizas.' : '.'}`;

  showModal(title, body, 'VOLVER AL MENÚ', returnToTitle);
}

function openWorldEventModal(eventId) {
  const event = WORLD_EVENTS[eventId];
  if (!event) return;
  const run = app.run;
  app.modalOpen = true;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">${event.title}</div>
      <div class="modal-body">${event.description}</div>
      <div class="event-choices">
        ${event.choices
          .map(
            (c, idx) =>
              `<button class="retro-btn ${idx === 0 ? 'primary' : ''}" data-event-choice="${idx}" type="button">${c.label}</button>`
          )
          .join('')}
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelectorAll('[data-event-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choiceIdx = Number(btn.dataset.eventChoice);
      const outcome = resolveEventChoice(eventId, choiceIdx, run, app.meta);
      markEventResolved(run.world, run.world.playerPos.x, run.world.playerPos.y);
      run.message = outcome;
      run.emote = 'alert';
      closeModal();

      if (run.corruption.stepsLeft <= 0) {
        triggerPermadeath();
        return;
      }
      soundEngine.playSfx('chest_loot');
      renderAll();
    });
  });
}

function commitSaveToSlot(slotIndex) {
  app.slots = saveToSlot(app.slots, slotIndex, {
    heroName: app.heroName,
    classId: app.selectedClassId,
    gender: app.selectedGender,
    meta: app.meta,
    world: app.worlds[1] || null,
    worlds: app.worlds,
    inventory: app.inventory,
  });
  persistSlots(app.slots);
  app.activeSlotIndex = slotIndex;
  app.tavernMode = 'hub';
  app.tavernNotice = `✓ Partida, equipo y mapas guardados en Ranura ${slotIndex + 1}.`;
  closeModal();
  soundEngine.playSfx('upgrade');
  renderAll();
}

function openSlotsModal(mode) {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.audioPanelOpen = false;

  renderSaveSlotsModal(
    dom.modalOverlay,
    { mode, slots: app.slots, activeSlotIndex: app.activeSlotIndex },
    {
      onSelectSlot: (idx) => {
        if (mode === 'load') {
          const loaded = loadFromSlot(app.slots, idx);
          if (!loaded) {
            soundEngine.playSfx('blocked');
            return;
          }
          app.meta = loaded.meta;
          app.inventory = loaded.inventory || createInitialInventory();
          app.worlds = loaded.worlds && Object.keys(loaded.worlds).length > 0
            ? loaded.worlds
            : loaded.world
              ? { [loaded.world.areaId || 1]: loaded.world }
              : {};
          app.activeAreaId = 1;
          app.selectedClassId = loaded.classId;
          app.selectedGender = loaded.gender;
          app.heroName = loaded.heroName;
          app.activeSlotIndex = idx;
          app.run = null;
          app.tavernMode = 'hub';
          app.tavernIntroStep = null;
          app.tavernNotice = `Partida cargada desde Ranura ${idx + 1}.`;
          app.screen = 'tavern';
          closeModal();
          soundEngine.playSfx('upgrade');
          renderAll();
          return;
        }

        if (app.slots[idx]) {
          soundEngine.playSfx('ui_click');
          renderConfirmSlotActionModal(
            dom.modalOverlay,
            {
              title: `SOBRESCRIBIR RANURA ${idx + 1}`,
              message: `La Ranura ${idx + 1} contiene a ${app.slots[idx].heroName}. ¿Deseas reemplazarla con ${app.heroName}?`,
              confirmLabel: 'SOBRESCRIBIR',
              danger: false,
            },
            {
              onCancel: () => {
                soundEngine.playSfx('ui_click');
                openSlotsModal('save');
              },
              onConfirm: () => commitSaveToSlot(idx),
            }
          );
        } else {
          commitSaveToSlot(idx);
        }
      },
      onDeleteSlot: (idx) => {
        const existing = app.slots[idx];
        if (!existing) return;
        soundEngine.playSfx('ui_click');
        renderConfirmSlotActionModal(
          dom.modalOverlay,
          {
            title: `BORRAR RANURA ${idx + 1}`,
            message: `¿Eliminar definitivamente la partida de ${existing.heroName}?`,
            confirmLabel: 'BORRAR',
            danger: true,
          },
          {
            onCancel: () => {
              soundEngine.playSfx('ui_click');
              openSlotsModal(mode);
            },
            onConfirm: () => {
              app.slots = deleteSlot(app.slots, idx);
              persistSlots(app.slots);
              if (app.activeSlotIndex === idx) {
                app.activeSlotIndex = null;
              }
              if (!hasAnySavedSlot(app.slots)) {
                app.titleIndex = 1;
              }
              soundEngine.playSfx('blocked');
              if (mode === 'load' && !hasAnySavedSlot(app.slots)) {
                closeModal();
                renderAll();
              } else {
                openSlotsModal(mode);
              }
            },
          }
        );
      },
      onClose: () => {
        soundEngine.playSfx('ui_click');
        closeModal();
        renderAll();
      },
    }
  );
}

function openOptionsModal() {
  app.modalOpen = true;
  app.audioPanelOpen = false;
  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">OPCIONES</div>
      <div class="options-modal-body">
        <div class="options-toggle-row">
          <span>FILTRO MONITOR CRT</span>
          <button id="opt-crt-btn" class="retro-btn" type="button">${app.crtEnabled ? 'ACTIVO [C]' : 'DESACTIVADO [C]'}</button>
        </div>
        <div class="options-toggle-row">
          <span>SONIDO GENERAL</span>
          <button id="opt-mute-btn" class="retro-btn" type="button">${app.audio.muted ? 'SILENCIADO [M]' : 'ACTIVO [M]'}</button>
        </div>
        <div class="options-toggle-row">
          <span>BANDA SONORA</span>
          <button id="opt-music-mode-btn" class="retro-btn" type="button">${app.audio.musicMode === 'custom' ? 'PISTAS PERSONALIZADAS' : 'FM PC-98 CLÁSICO'}</button>
        </div>
        <div class="audio-slider-row">
          <label for="opt-slider-music">MÚSICA</label>
          <input id="opt-slider-music" type="range" min="0" max="100" value="${app.audio.musicVolume}">
          <span id="opt-val-music">${app.audio.musicVolume}%</span>
        </div>
        <div class="audio-slider-row">
          <label for="opt-slider-sfx">EFECTOS</label>
          <input id="opt-slider-sfx" type="range" min="0" max="100" value="${app.audio.sfxVolume}">
          <span id="opt-val-sfx">${app.audio.sfxVolume}%</span>
        </div>
      </div>
      <button id="opt-close-btn" class="retro-btn primary" type="button">CERRAR</button>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  const optCrt = document.getElementById('opt-crt-btn');
  const optMute = document.getElementById('opt-mute-btn');
  const optMusicMode = document.getElementById('opt-music-mode-btn');
  const optMusic = document.getElementById('opt-slider-music');
  const optSfx = document.getElementById('opt-slider-sfx');
  const optValMusic = document.getElementById('opt-val-music');
  const optValSfx = document.getElementById('opt-val-sfx');

  optCrt?.addEventListener('click', () => {
    app.crtEnabled = !app.crtEnabled;
    soundEngine.playSfx('ui_click');
    optCrt.textContent = app.crtEnabled ? 'ACTIVO [C]' : 'DESACTIVADO [C]';
    dom.crtScreen.classList.toggle('crt-enabled', app.crtEnabled);
  });

  optMute?.addEventListener('click', () => {
    handleToggleMute();
    optMute.textContent = app.audio.muted ? 'SILENCIADO [M]' : 'ACTIVO [M]';
  });

  optMusicMode?.addEventListener('click', () => {
    toggleMusicMode(app.audio);
    saveAudio(app.audio);
    soundEngine.applyVolumes(app.audio);
    soundEngine.playSfx('ui_click');
    optMusicMode.textContent = app.audio.musicMode === 'custom' ? 'PISTAS PERSONALIZADAS' : 'FM PC-98 CLÁSICO';
    renderAudioControls();
  });

  optMusic?.addEventListener('input', (e) => {
    setMusicVolume(app.audio, e.target.value);
    saveAudio(app.audio);
    soundEngine.applyVolumes(app.audio);
    optValMusic.textContent = `${app.audio.musicVolume}%`;
    renderAudioControls();
  });

  optSfx?.addEventListener('input', (e) => {
    setSfxVolume(app.audio, e.target.value);
    saveAudio(app.audio);
    soundEngine.applyVolumes(app.audio);
    optValSfx.textContent = `${app.audio.sfxVolume}%`;
    renderAudioControls();
  });

  optSfx?.addEventListener('change', () => soundEngine.playSfx('ui_click'));

  document.getElementById('opt-close-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
    renderAll();
  });
}

function renderInventoryModalOverlay() {
  if (!app.inventoryModalOpen) return;

  const isTavern = app.screen === 'tavern';
  const mode = isTavern ? 'tavern' : app.run?.mode === 'combat' ? 'combat' : 'explore';
  const target = isTavern ? app.inventory : app.run?.player;
  if (!target) return;

  const variant = getClassVariant(app.selectedClassId, app.selectedGender);
  const stats = isTavern
    ? computePlayerStats(app.selectedClassId, app.meta.statPoints?.[app.selectedClassId], target.equipment)
    : {
        hp: target.hp,
        maxHp: target.maxHp,
        armor: target.armor,
        attack: target.attack,
        luck: target.luck,
        adaptation: target.adaptation,
      };

  const syncAfterMutation = (statusMsg = '') => {
    app.inventoryStatusMsg = statusMsg;
    if (app.run) {
      app.run.corruption = syncCorruptionMaxSteps(app.run.corruption, app.run.player.adaptation);
      app.inventory = extractInventoryFromPlayer(app.run.player);
    }
    renderAll();
    renderInventoryModalOverlay();
  };

  renderInventoryModal(
    dom.modalOverlay,
    {
      mode,
      heroName: app.heroName,
      classTitle: variant.classTitle,
      stats,
      gold: target.gold,
      equipment: target.equipment,
      backpack: target.backpack,
      potions: target.potions,
      selected: app.inventorySelection,
      statusMsg: app.inventoryStatusMsg,
    },
    {
      onSelect: (sel) => {
        app.inventorySelection = sel;
        app.inventoryStatusMsg = '';
        soundEngine.playSfx('ui_click');
        renderInventoryModalOverlay();
      },
      onEquip: (bagIndex) => {
        const res = equipFromBackpack(target, bagIndex);
        if (!res.equipped) {
          soundEngine.playSfx('blocked');
          return;
        }
        soundEngine.playSfx('equip');
        app.inventorySelection = { container: 'equipment', key: res.slotName };
        const equippedData = getItemData(res.itemId);
        if (app.run) {
          app.run.message = `Equipaste ${equippedData.name}.`;
          app.run.emote = 'happy';
        }
        syncAfterMutation(`Equipado: ${equippedData.name}.`);
      },
      onUnequip: (slotName) => {
        const res = unequipItem(target, slotName);
        if (!res.unequipped) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg =
            res.reason === 'backpack_full'
              ? 'Mochila llena (12/12): libera espacio antes de desequipar.'
              : 'No se pudo desequipar.';
          renderInventoryModalOverlay();
          return;
        }
        soundEngine.playSfx('equip');
        app.inventorySelection = { container: 'backpack', key: res.bagIndex };
        const unequippedData = getItemData(res.itemId);
        if (app.run) {
          app.run.message = `Guardaste ${unequippedData.name} en la Mochila.`;
        }
        syncAfterMutation(`Desequipado: ${unequippedData.name}.`);
      },
      onUsePotion: (container, idx) => {
        if (isTavern || !app.run) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg = 'Las pociones solo se usan al explorar el valle o en combate.';
          renderInventoryModalOverlay();
          return;
        }
        if (mode === 'combat' && app.run.combat?.status === 'active') {
          const itemId = container === 'backpack' ? app.run.player.backpack[idx] : app.run.player.potions[idx];
          if (!itemId) return;
          const res = useCombatPotion(app.run.combat, app.run.player, itemId, app.run.corruption);
          if (!res.used) {
            soundEngine.playSfx('blocked');
            return;
          }
          if (res.corruption) app.run.corruption = res.corruption;
          if (container === 'backpack') {
            app.run.player.backpack[idx] = null;
          } else {
            app.run.player.potions[idx] = null;
          }
          app.run.emote = 'happy';
          soundEngine.playSfx('potion');
          app.inventorySelection = null;
          syncAfterMutation(`Usaste ${getItemData(itemId).name} en combate.`);
          return;
        }
        const res = usePotionOutsideCombat(
          app.run,
          idx,
          container === 'backpack' ? 'backpack' : 'potions'
        );
        if (!res.used) {
          soundEngine.playSfx('blocked');
          return;
        }
        soundEngine.playSfx('potion');
        app.inventorySelection = null;
        syncAfterMutation(app.run.message);
      },
      onMoveToQuick: (bagIndex, quickSlotIndex) => {
        const res = movePotionToQuickSlot(target, bagIndex, quickSlotIndex);
        if (!res.moved) {
          soundEngine.playSfx('blocked');
          return;
        }
        soundEngine.playSfx('ui_click');
        app.inventorySelection = { container: 'potions', key: quickSlotIndex };
        syncAfterMutation(`${getItemData(res.itemId).name} colocada en P${quickSlotIndex + 1}.`);
      },
      onMoveToBag: (quickSlotIndex) => {
        const res = moveQuickSlotToBackpack(target, quickSlotIndex);
        if (!res.moved) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg =
            res.reason === 'backpack_full'
              ? 'Mochila llena (12/12): usa o tira algo primero.'
              : 'No se pudo mover la poción.';
          renderInventoryModalOverlay();
          return;
        }
        soundEngine.playSfx('ui_click');
        app.inventorySelection = { container: 'backpack', key: res.bagIndex };
        syncAfterMutation(`${getItemData(res.itemId).name} guardada en la Mochila.`);
      },
      onDiscard: (container, idx) => {
        const res =
          container === 'backpack'
            ? discardBackpackItem(target, idx)
            : discardQuickPotion(target, idx);
        if (!res.discarded) {
          soundEngine.playSfx('blocked');
          return;
        }
        soundEngine.playSfx('blocked');
        app.inventorySelection = null;
        syncAfterMutation(`Descartaste ${getItemData(res.itemId).name}.`);
      },
      onSell: (container, idx) => {
        if (!isTavern) {
          soundEngine.playSfx('blocked');
          return;
        }
        const res = sellItemFromInventory(app.inventory, container, idx);
        if (!res.sold) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg =
            res.reason === 'must_unequip_first'
              ? 'Desequipa el objeto antes de venderlo.'
              : 'No se pudo vender ese objeto.';
          renderInventoryModalOverlay();
          return;
        }
        soundEngine.playSfx('chest_loot');
        app.inventorySelection = null;
        app.tavernNotice = `Vendiste ${res.itemName} por +${res.price} Oro.`;
        syncAfterMutation(`Vendiste ${res.itemName} (+${res.price} Oro).`);
      },
      onOpenShop: () => {
        if (!isTavern) return;
        app.inventoryModalOpen = false;
        app.inventorySelection = null;
        app.inventoryStatusMsg = '';
        openShopModal();
      },
      onForge: (container, key) => {
        if (!isTavern) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg = 'Solo puedes forjar armas en la Taberna.';
          renderInventoryModalOverlay();
          return;
        }
        const res = upgradeWeaponInInventory(app.inventory, container, key);
        if (!res.upgraded) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg =
            res.reason === 'insufficient_gold'
              ? `Necesitas ${res.cost} de Oro para forjar esta arma.`
              : 'Esta arma ya alcanzó la forja máxima (+3).';
          renderInventoryModalOverlay();
          return;
        }
        soundEngine.playSfx('upgrade');
        app.tavernNotice = `Forjaste ${res.itemName} (-${res.cost} Oro).`;
        syncAfterMutation(`¡Forja exitosa! ${res.itemName} (+1 ATQ por -${res.cost} Oro).`);
      },
      onMoveSlot: (from, to) => {
        const res = moveInventorySlot(target, from, to);
        if (!res.moved) {
          soundEngine.playSfx('blocked');
          app.inventoryStatusMsg =
            res.reason === 'not_potion'
              ? 'Solo las pociones pueden ir en las ranuras rápidas P1/P2.'
              : 'Esa ranura no es compatible con este objeto.';
          renderInventoryModalOverlay();
          return;
        }
        soundEngine.playSfx(res.equipmentChanged ? 'equip' : 'ui_click');
        app.inventorySelection = to;
        const movedItem = getItemData(res.itemId);
        if (app.run && res.equipmentChanged) {
          app.run.message =
            to.container === 'equipment'
              ? `Equipaste ${movedItem.name}.`
              : `Guardaste ${movedItem.name} en la Mochila.`;
          app.run.emote = 'happy';
        }
        const verb = to.container === 'equipment' ? 'Equipado' : 'Movido';
        syncAfterMutation(`${verb}: ${movedItem.name}.`);
      },
      onSortBackpack: () => {
        const res = sortBackpack(target);
        if (!res.sorted) return;
        soundEngine.playSfx('ui_click');
        app.inventorySelection = null;
        syncAfterMutation('Mochila ordenada por tipo y rareza.');
      },
      onQuickAction: (loc) => {
        if (loc.container === 'backpack') {
          const item = getItemData(target.backpack?.[loc.key]);
          if (!item) return;
          if (item.type === 'potion') {
            const freeQuick = target.potions.findIndex((p) => p === null);
            const quickIdx = freeQuick !== -1 ? freeQuick : 0;
            const res = movePotionToQuickSlot(target, loc.key, quickIdx);
            if (res.moved) {
              soundEngine.playSfx('ui_click');
              app.inventorySelection = { container: 'potions', key: quickIdx };
              syncAfterMutation(`${item.name} colocada en P${quickIdx + 1}.`);
            }
            return;
          }
          const eq = equipFromBackpack(target, loc.key);
          if (eq.equipped) {
            soundEngine.playSfx('equip');
            app.inventorySelection = { container: 'equipment', key: eq.slotName };
            if (app.run) {
              app.run.message = `Equipaste ${item.name}.`;
              app.run.emote = 'happy';
            }
            syncAfterMutation(`Equipado: ${item.name}.`);
          }
          return;
        }
        if (loc.container === 'equipment') {
          const uneq = unequipItem(target, loc.key);
          if (!uneq.unequipped) {
            soundEngine.playSfx('blocked');
            app.inventoryStatusMsg = 'Mochila llena (12/12): libera espacio antes de desequipar.';
            renderInventoryModalOverlay();
            return;
          }
          soundEngine.playSfx('equip');
          app.inventorySelection = { container: 'backpack', key: uneq.bagIndex };
          syncAfterMutation(`Desequipado: ${getItemData(uneq.itemId).name}.`);
          return;
        }
        if (loc.container === 'potions') {
          const back = moveQuickSlotToBackpack(target, loc.key);
          if (!back.moved) {
            soundEngine.playSfx('blocked');
            app.inventoryStatusMsg = 'Mochila llena (12/12).';
            renderInventoryModalOverlay();
            return;
          }
          soundEngine.playSfx('ui_click');
          app.inventorySelection = { container: 'backpack', key: back.bagIndex };
          syncAfterMutation(`${getItemData(back.itemId).name} guardada en la Mochila.`);
        }
      },
      onClose: () => {
        soundEngine.playSfx('ui_click');
        closeInventoryModal();
        renderAll();
      },
    }
  );
}

function findFirstOccupiedInventorySelection() {
  const target = app.screen === 'tavern' || !app.run ? app.inventory : app.run.player;
  if (!target) return null;
  const bagIdx = (target.backpack || []).findIndex((id) => Boolean(id));
  if (bagIdx !== -1) return { container: 'backpack', key: bagIdx };
  const potIdx = (target.potions || []).findIndex((id) => Boolean(id));
  if (potIdx !== -1) return { container: 'potions', key: potIdx };
  for (const eqSlot of ['weapon', 'armor', 'amulet', 'ring']) {
    if (target.equipment?.[eqSlot]) return { container: 'equipment', key: eqSlot };
  }
  return null;
}

function openInventoryModal(initialSelection = null) {
  app.modalOpen = true;
  app.inventoryModalOpen = true;
  app.shopModalOpen = false;
  app.audioPanelOpen = false;
  const sel = initialSelection || findFirstOccupiedInventorySelection();
  app.inventorySelection = sel;
  app.inventoryStatusMsg = '';
  app.kbdFocus = {
    scope: 'modal',
    index: -1,
    anchor: sel ? `slot:${sel.container}:${sel.key}` : null,
  };
  hideTooltip();
  soundEngine.playSfx('ui_click');
  renderInventoryModalOverlay();
}

function closeInventoryModal() {
  app.inventoryModalOpen = false;
  app.inventorySelection = null;
  app.inventoryStatusMsg = '';
  closeModal();
}

function renderShopModalOverlay() {
  if (!app.shopModalOpen) return;
  renderShopModal(
    dom.modalOverlay,
    {
      heroName: app.heroName,
      gold: app.inventory.gold,
      equipment: app.inventory.equipment,
      backpack: app.inventory.backpack,
      potions: app.inventory.potions,
      stock: TAVERN_SHOP_STOCK,
      statusMsg: app.shopStatusMsg,
    },
    {
      onBuy: (itemId, price) => {
        const res = buyShopItem(app.inventory, itemId, price);
        if (!res.bought) {
          soundEngine.playSfx('blocked');
          app.shopStatusMsg =
            res.reason === 'insufficient_gold'
              ? `Oro insuficiente: necesitas ${res.cost} Oro.`
              : 'Sin espacio en Mochila o Pociones: vende algo primero.';
          renderShopModalOverlay();
          return;
        }
        soundEngine.playSfx('chest_loot');
        app.tavernNotice = `Compraste ${res.itemName} por ${res.price} Oro.`;
        app.shopStatusMsg = `¡Comprado! ${res.itemName} (-${res.price} Oro).`;
        renderAll();
        renderShopModalOverlay();
      },
      onOpenInventory: () => {
        app.shopModalOpen = false;
        app.shopStatusMsg = '';
        openInventoryModal(null);
      },
      onClose: () => {
        soundEngine.playSfx('ui_click');
        app.shopModalOpen = false;
        app.shopStatusMsg = '';
        closeModal();
        renderAll();
      },
    }
  );
}

function openShopModal() {
  app.modalOpen = true;
  app.shopModalOpen = true;
  app.inventoryModalOpen = false;
  app.audioPanelOpen = false;
  app.shopStatusMsg = '';
  hideTooltip();
  soundEngine.playSfx('ui_click');
  renderShopModalOverlay();
}

function openHelpModal() {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide help-modal">
      <div class="modal-title">CONTROLES Y GUÍA</div>
      <div class="help-list">
        <div><strong>Áreas, Portones y Minimapa:</strong> Hay <strong>3 Áreas</strong> progresivas. Vence al Jefe de las Ruinas para obtener su <strong>Llave</strong>, abre el <strong>Portón Sellado</strong> y desbloquea la zona siguiente. Pasa el cursor sobre el <strong>minimapa</strong> para inspeccionar cualquier punto.</div>
        <div><strong>Reloj de Mano Corrupto:</strong> Sales con <strong>40 pasos</strong> (+3 por cada punto en <strong>Adaptación</strong>). A mayor corrupción suben Daño y recompensas, pero baja Precisión, pierdes Vida y salen más enemigos. ¡Tanto 0 pasos como caer en combate causan <strong>muerte permanente</strong>!</div>
        <div><strong>Mochila, Forja y Tienda [I]:</strong> Gestiona 12 espacios y 10 armas con rarezas. En la <strong>Taberna</strong> puedes <strong>comprar</strong> en la Tienda de Varek, <strong>vender</strong> armas, pociones, anillos o amuletos sobrantes por Oro y <strong>forjar</strong> armas hasta <strong>+3</strong>.</div>
        <div><strong>Subida de Nivel y Curación:</strong> Gasta Conocimiento en la Taberna para ganar <strong>+1 punto definitivo</strong>. Solo te curas con pociones, en <strong>hogueras del mapa</strong> (1 uso por salida) o entrando en la <strong>Taberna</strong>.</div>
        <div><strong>Combate Táctico [1–6]:</strong> [1] Rápido (+1 ⚡), [2] Rompeguardia (-2 ⛨), [3] Guardia / Parry (-55% daño, bloquea estados y Contraataca), [4] Táctica (1⚡), [5] Remate (2⚡) y [6] Poción rápida (libre).</div>
        <div><strong>Postura y Quiebre:</strong> Reduce la Postura (⛨) enemiga a 0 para <strong>QUEBRAR</strong> al enemigo: cancela su próximo ataque y recibe <strong>+40% daño</strong>.</div>
        <div><strong>Teclado completo:</strong> [WASD / Flechas] moverse y navegar en 2D, [Enter / Espacio] confirmar, [1–2] pociones al explorar, [I] Mochila ([E] rápido, [Tab] acciones), [H] Ayuda, [M] Audio, [C] CRT y [Esc] volver.</div>
        <div><strong>Mando / Gamepad:</strong> [D-Pad / Stick Izq.] moverse y navegar 2D (incluida cuadrícula de combate), [A / ✕] confirmar, [X / □] rápido en Mochila, [B / ○] volver, [Y / △ o Start] Mochila, [LB / RB] pociones, acciones o 1X/2X, [Select] Guía.</div>
      </div>
      <button id="help-close-btn" class="retro-btn primary" type="button">ENTENDIDO</button>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');
  document.getElementById('help-close-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function handleTitleActivate(itemId) {
  if (itemId === 'load_game') {
    if (!hasAnySavedSlot(app.slots)) {
      soundEngine.playSfx('blocked');
      return;
    }
    soundEngine.playSfx('ui_click');
    openSlotsModal('load');
  } else if (itemId === 'new_game') {
    soundEngine.playSfx('ui_click');
    app.meta = createMetaState();
    app.inventory = createInitialInventory();
    app.worlds = {};
    app.activeAreaId = 1;
    app.activeSlotIndex = null;
    app.selectedClassId = 'berserker';
    app.selectedGender = 'female';
    app.heroName = getDefaultHeroName('berserker', 'female');
    app.run = null;
    app.tavernMode = 'intro';
    app.tavernIntroStep = 0;
    app.tavernNotice = '';
    app.screen = 'charselect';
    renderAll();
  } else if (itemId === 'options') {
    soundEngine.playSfx('ui_click');
    openOptionsModal();
  } else if (itemId === 'help') {
    soundEngine.playSfx('ui_click');
    openHelpModal();
  }
}

function syncAudioTrack() {
  const tier = app.run
    ? getCorruptionTier(app.run.corruption, app.run.player?.adaptation || 0)
    : null;
  const track = resolveTrackForContext({
    screen: app.screen,
    mode: app.run?.mode,
    corruptionTier: tier?.id,
    isBoss: Boolean(app.run?.combat?.enemy?.isBoss),
    bossPhase2: Boolean(app.run?.combat?.bossPhase2),
  });
  soundEngine.setTrack(track);

  let intensity = 0;
  if (app.run?.mode === 'combat') {
    const lowHp = Boolean(app.run.player && app.run.player.hp <= app.run.player.maxHp * 0.35);
    intensity = app.run.combat?.bossPhase2 || lowHp ? 2 : 1;
  } else if (tier?.id === 'abyss') {
    intensity = 1;
  }
  soundEngine.setIntensity?.(intensity);
}

function renderAudioControls() {
  dom.btnMute.textContent = app.audio.muted ? 'MUTE' : 'SON';
  dom.btnMute.classList.toggle('is-muted', app.audio.muted);
  dom.popoverMuteBtn.textContent = app.audio.muted ? 'ACTIVAR AUDIO [M]' : 'SILENCIAR TODO [M]';
  dom.sliderMusic.value = String(app.audio.musicVolume);
  dom.sliderSfx.value = String(app.audio.sfxVolume);
  dom.valMusic.textContent = `${app.audio.musicVolume}%`;
  dom.valSfx.textContent = `${app.audio.sfxVolume}%`;
  dom.audioPopover.classList.toggle('hidden', !app.audioPanelOpen);
}

function handleToggleMute() {
  toggleMute(app.audio);
  saveAudio(app.audio);
  soundEngine.applyVolumes(app.audio);
  if (!app.audio.muted) {
    soundEngine.unlock().then(() => {
      syncAudioTrack();
      soundEngine.playSfx('ui_click');
    });
  }
  renderAll();
}

function handleToggleAudioPanel() {
  app.audioPanelOpen = !app.audioPanelOpen;
  soundEngine.playSfx('ui_click');
  renderAudioControls();
}

function returnToTavern(
  notice = 'Regresaste a El Último Rescoldo. Habla con Varek si deseas guardar tu progreso y mapa.'
) {
  if (app.run?.player) {
    app.inventory = extractInventoryFromPlayer(app.run.player);
  }
  app.tavernMode = 'hub';
  app.tavernIntroStep = null;
  app.tavernNotice = notice;
  app.screen = 'tavern';
  app.run = null;
  app.lastRenderedCombatSeq = 0;
  if (dom.portraitFloatLayer) dom.portraitFloatLayer.innerHTML = '';
  closeModal();
  hideTooltip();
  renderAll();
}

function returnToTitle() {
  clearEnemyTurnTimers();
  app.screen = 'title';
  app.audioPanelOpen = false;
  app.titleIndex = hasAnySavedSlot(app.slots) ? 0 : 1;
  app.lastRenderedCombatSeq = 0;
  if (dom.portraitFloatLayer) dom.portraitFloatLayer.innerHTML = '';
  closeModal();
  hideTooltip();
  renderAll();
}

function startRun(
  classId = app.selectedClassId,
  gender = app.selectedGender,
  heroName = app.heroName,
  options = {}
) {
  app.selectedClassId = classId;
  app.selectedGender = gender;
  app.meta.runs += 1;

  const areaId = Number(options.areaId) || app.activeAreaId || 1;
  app.activeAreaId = areaId;
  const existingWorld = app.worlds[areaId] || null;

  app.run = createRunState(app.meta, classId, Date.now(), {
    gender,
    heroName,
    areaId,
    existingWorld,
    inventory: app.inventory,
    encounterSeed: Date.now() ^ (app.meta.runs * 2654435761),
  });
  app.worlds[areaId] = app.run.world;
  app.run.message = `Exploras ${getAreaConfig(areaId).name}. Regresa a la Taberna o busca un atajo antes de que se agote tu reloj.`;

  if (options.startWaystone) {
    const tier = getCorruptionTier(app.run.corruption, app.run.player.adaptation);
    teleportPlayer(app.run.world, options.startWaystone, tier.visionRadius);
    const adv = advanceCorruption(app.run.corruption, WAYSTONE_TRAVEL_COST, app.run.player.adaptation);
    app.run.corruption = adv.state;
    app.run.message = `Viajaste a ${options.startWaystone.label} (${getAreaConfig(areaId).shortName}, -${WAYSTONE_TRAVEL_COST} pasos).`;
  }

  app.screen = 'game';
  app.audioPanelOpen = false;
  closeModal();
  soundEngine.playSfx('ui_click');
  renderAll();
}

function openTavernFastTravelModal() {
  const world = app.worlds[app.activeAreaId];
  const stones = world ? getUnlockedWaystones(world) : [];
  if (stones.length === 0) return;

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  soundEngine.playSfx('ui_click');

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">VIAJE RÁPIDO — PIEDRAS DE SENDA</div>
      <div class="modal-body">
        Elige un monolito desbloqueado para iniciar la expedición directamente ahí. El cruce por la niebla cuesta <strong>${WAYSTONE_TRAVEL_COST} pasos</strong> de tu Reloj Corrupto.
      </div>
      <div class="event-choices">
        ${stones
          .map(
            (st, idx) =>
              `<button class="retro-btn ${idx === 0 ? 'primary' : ''}" data-fast-stone="${idx}" type="button">${st.label.toUpperCase()} (${st.x},${st.y}) · -${WAYSTONE_TRAVEL_COST} PASOS</button>`
          )
          .join('')}
        <button id="fast-travel-cancel" class="retro-btn" type="button">CANCELAR</button>
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelectorAll('[data-fast-stone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const stone = stones[Number(btn.dataset.fastStone)];
      closeModal();
      startRun(app.selectedClassId, app.selectedGender, app.heroName, { startWaystone: stone });
    });
  });

  dom.modalOverlay.querySelector('#fast-travel-cancel')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function openWaystoneModal(x, y, info) {
  const run = app.run;
  if (!run) return;
  const others = getUnlockedWaystones(run.world).filter((s) => s.key !== info.key);
  const canReturnTavern = run.corruption.stepsLeft >= WAYSTONE_TRAVEL_COST;
  const canJumpStone = run.corruption.stepsLeft > WAYSTONE_TRAVEL_COST;

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">${info.label.toUpperCase()}</div>
      <div class="modal-body">
        ${
          info.newlyUnlocked
            ? '<p style="color:var(--accent-gold);margin-bottom:6px;">★ ¡Piedra de Senda desbloqueada para siempre en este mundo!</p>'
            : ''
        }
        <p>Las runas cian abren un atajo entre la niebla. Viajar a la Taberna o a otra Piedra activada cuesta <strong>${WAYSTONE_TRAVEL_COST} pasos</strong> (tienes ${run.corruption.stepsLeft}).</p>
      </div>
      <div class="event-choices">
        <button id="ws-to-tavern" class="retro-btn primary" type="button" ${canReturnTavern ? '' : 'disabled'}>
          VOLVER A LA TABERNA (-${WAYSTONE_TRAVEL_COST} PASOS)
        </button>
        ${others
          .map(
            (st, idx) =>
              `<button class="retro-btn" data-ws-dest="${idx}" type="button" ${canJumpStone ? '' : 'disabled'}>IR A ${st.label.toUpperCase()} (${st.x},${st.y}) · -${WAYSTONE_TRAVEL_COST} PASOS</button>`
          )
          .join('')}
        <button id="ws-stay" class="retro-btn" type="button">SEGUIR EXPLORANDO</button>
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelector('#ws-to-tavern')?.addEventListener('click', () => {
    closeModal();
    soundEngine.playSfx('campfire');
    returnToTavern(
      `Regresaste por la ${info.label} a El Último Rescoldo (-${WAYSTONE_TRAVEL_COST} pasos consumidos en el cruce).`
    );
  });

  dom.modalOverlay.querySelectorAll('[data-ws-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = others[Number(btn.dataset.wsDest)];
      if (!dest) return;
      const adv = advanceCorruption(run.corruption, WAYSTONE_TRAVEL_COST, run.player.adaptation);
      run.corruption = adv.state;
      closeModal();
      if (adv.permadeath) {
        renderAll();
        triggerPermadeath();
        return;
      }
      const nextTier = getCorruptionTier(run.corruption, run.player.adaptation);
      teleportPlayer(run.world, dest, nextTier.visionRadius);
      soundEngine.playSfx('upgrade');
      run.emote = 'happy';
      run.message = `Atajo completado hasta ${dest.label} (-${WAYSTONE_TRAVEL_COST} pasos).`;
      renderAll();
    });
  });

  dom.modalOverlay.querySelector('#ws-stay')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function openPurifyShrineModal(x, y) {
  const run = app.run;
  if (!run) return;
  const canAfford = run.player.gold >= PURIFY_SHRINE_GOLD_COST;

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">SANTUARIO PURIFICADOR</div>
      <div class="modal-body">
        <p>Un obelisco antiguo irradia calor limpio en mitad del valle. Puedes depositar una ofrenda de Oro para despejar tu Reloj de Mano en esta ruta.</p>
        <p style="margin-top:6px;color:var(--border-bright);">Oro actual: <strong>${run.player.gold}</strong> · Reloj: <strong>${run.corruption.stepsLeft}/${run.corruption.maxSteps} pasos</strong></p>
      </div>
      <div class="event-choices">
        <button id="shrine-offer-btn" class="retro-btn primary" type="button" ${canAfford ? '' : 'disabled'}>
          OFRECER ${PURIFY_SHRINE_GOLD_COST} ORO (+${PURIFY_SHRINE_STEPS} PASOS)
        </button>
        <button id="shrine-skip-btn" class="retro-btn" type="button">SEGUIR ADELANTE</button>
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelector('#shrine-offer-btn')?.addEventListener('click', () => {
    if (run.player.gold < PURIFY_SHRINE_GOLD_COST) return;
    run.player.gold -= PURIFY_SHRINE_GOLD_COST;
    const pur = purifyCorruption(run.corruption, PURIFY_SHRINE_STEPS);
    run.corruption = pur.state;
    markShrineUsed(run.world, x, y);
    soundEngine.playSfx('campfire');
    run.emote = 'happy';
    run.message = `Obelisco activado (-${PURIFY_SHRINE_GOLD_COST} Oro): recuperas +${pur.stepsRestored} pasos en tu Reloj.`;
    closeModal();
    renderAll();
  });

  dom.modalOverlay.querySelector('#shrine-skip-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function openAreaGateModal() {
  const run = app.run;
  if (!run) return;
  const currentArea = getAreaConfig(run.world.areaId || 1);
  if (!currentArea.nextAreaId) return;
  const nextArea = getAreaConfig(currentArea.nextAreaId);
  const alreadyOpen = app.meta.unlockedAreas.includes(nextArea.id);
  const hasKey = Boolean(currentArea.dropKeyId && app.meta.keys.includes(currentArea.dropKeyId));

  const crossToNextArea = () => {
    unlockArea(app.meta, nextArea.id);
    app.activeAreaId = nextArea.id;
    const encounterSeed = Date.now() ^ (nextArea.id * 9973);
    const nextWorld = app.worlds[nextArea.id]
      ? populateWorldEncounters(app.worlds[nextArea.id], encounterSeed)
      : createWorld(Date.now() ^ (nextArea.id * 7919), encounterSeed, nextArea.id);
    app.worlds[nextArea.id] = nextWorld;

    const pur = purifyCorruption(run.corruption, 10);
    run.corruption = pur.state;
    run.world = nextWorld;
    run.areaId = nextArea.id;
    run.emote = 'happy';
    run.message = `Entraste a ${nextArea.name} (+${pur.stepsRestored} pasos al cruzar el umbral).`;
    soundEngine.playSfx('upgrade');
    closeModal();
    renderAll();
  };

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;

  const bodyHtml = alreadyOpen
    ? `<p>El <strong>Portón</strong> está abierto hacia <strong>${nextArea.name}</strong>. Al cruzarlo recibirás un respiro de <strong>+10 pasos</strong> y hallarás enemigos más fuertes y botín superior.</p>`
    : hasKey
      ? `<p>Tienes la <strong>${currentArea.dropKeyName}</strong> que custodiaba ${currentArea.bossName}. Puedes romper el sello para siempre y entrar a <strong>${nextArea.name}</strong> (+10 pasos).</p>`
      : `<p>Este <strong>Portón</strong> sella el camino hacia <strong>${nextArea.name}</strong>.</p><p style="margin-top:6px;color:var(--accent-gold);">Derrota a <strong>${currentArea.bossName}</strong> en las Ruinas para conseguir la <strong>${currentArea.dropKeyName}</strong>.</p>`;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">${alreadyOpen ? 'PORTÓN ABIERTO' : 'PORTÓN SELLADO'} — ${nextArea.shortName}</div>
      <div class="modal-body">${bodyHtml}</div>
      <div class="event-choices">
        ${
          alreadyOpen
            ? `<button id="gate-enter-btn" class="retro-btn primary" type="button">CRUZAR A ${nextArea.name.toUpperCase()} (+10 PASOS)</button>`
            : hasKey
              ? `<button id="gate-unlock-enter-btn" class="retro-btn primary" type="button">ABRIR CON ${currentArea.dropKeyName.toUpperCase()} Y CRUZAR</button>`
              : ''
        }
        <button id="gate-stay-btn" class="retro-btn" type="button">SEGUIR EN ${currentArea.shortName}</button>
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelector('#gate-enter-btn')?.addEventListener('click', crossToNextArea);
  dom.modalOverlay.querySelector('#gate-unlock-enter-btn')?.addEventListener('click', crossToNextArea);
  dom.modalOverlay.querySelector('#gate-stay-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function handleStepTo(tx, ty) {
  const run = app.run;
  if (!run || run.mode !== 'explore' || app.modalOpen) return;

  const currentTier = getCorruptionTier(run.corruption, run.player.adaptation);
  const res = movePlayer(run.world, tx, ty, currentTier.visionRadius);
  if (!res.moved) {
    if (res.reason === 'blocked') {
      soundEngine.playSfx('blocked');
      run.message = 'Terreno intransitable: rodea los árboles y rocas.';
      renderAll();
    }
    return;
  }

  if (res.enteredTavern) {
    soundEngine.playSfx('campfire');
    returnToTavern(
      'Entraste a El Último Rescoldo: tus heridas sanaron y la niebla corrupta abandonó tu reloj.'
    );
    return;
  }

  soundEngine.playSfx('step');
  const adv = advanceCorruption(run.corruption, 1, run.player.adaptation);
  run.corruption = adv.state;

  if (adv.permadeath) {
    renderAll();
    triggerPermadeath();
    return;
  }

  if (adv.hpDrain > 0) {
    run.player.hp = Math.max(1, run.player.hp - adv.hpDrain);
  }

  if (res.campfireAvailable) {
    const rest = restAtWorldCampfire(run.corruption, run.player);
    run.corruption = rest.corruption;
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + rest.hpHealed);
    markCampfireUsed(run.world, tx, ty);
    soundEngine.playSfx('campfire');
    run.emote = 'happy';
    run.message = `Hoguera encendida: recuperas +${rest.hpHealed} HP y +${rest.stepsRestored} pasos en tu reloj.`;
  } else if (res.tile === 'campfire') {
    run.emote = 'normal';
    run.message = 'Cenizas frías: esta hoguera ya fue usada en esta salida.';
  } else if (res.watchtowerReached) {
    const tower = activateWatchtower(run.world, tx, ty);
    soundEngine.playSfx('upgrade');
    run.emote = 'happy';
    run.message = `¡Atalaya! Mapa explorado al ${tower.exploredPct}% y ${tower.unopenedChests} cofre(s) marcados en tu minimapa.`;
  } else if (res.waystoneReached) {
    const stoneInfo = unlockWaystone(run.world, tx, ty);
    soundEngine.playSfx(stoneInfo.newlyUnlocked ? 'upgrade' : 'ui_click');
    run.emote = 'happy';
    run.message = stoneInfo.newlyUnlocked
      ? `¡${stoneInfo.label} desbloqueada para siempre!`
      : `Llegas a ${stoneInfo.label}.`;
    renderAll();
    openWaystoneModal(tx, ty, stoneInfo);
    return;
  } else if (res.shrineAvailable) {
    run.emote = 'alert';
    run.message = 'Santuario Purificador: puedes ofrecer 15 Oro para recuperar +15 pasos.';
    renderAll();
    openPurifyShrineModal(tx, ty);
    return;
  } else if (res.shrineUsed) {
    run.emote = 'normal';
    run.message = 'Obelisco en silencio: ya recibiste su purificación en esta salida.';
  } else if (res.gateReached) {
    run.emote = 'alert';
    run.message = 'Has llegado al Portón entre Áreas.';
    renderAll();
    openAreaGateModal();
    return;
  } else if (res.chestLoot) {
    soundEngine.playSfx('chest_loot');
    run.player.gold += res.chestLoot.gold;
    const added = addItem(run.player, res.chestLoot.itemId);
    const item = getItemData(res.chestLoot.itemId);
    run.emote = 'happy';
    run.message = `¡Cofre! +${res.chestLoot.gold} oro y ${item.name} (${item.rarityLabel})${added.added ? '' : ' (inventario lleno)'}.`;
  } else {
    run.emote = adv.tier.id !== 'lucid' ? 'alert' : 'normal';
    run.message =
      adv.tier.id === 'abyss'
        ? `¡Niebla del Abismo! (-1 HP, Prec. ${adv.tier.accuracy}%). Regresa a la Taberna o busca una hoguera.`
        : adv.tier.id === 'corrupted'
          ? `Niebla corrupta (${adv.percent}%): más recompensa, pero tu precisión cae a ${adv.tier.accuracy}%.`
          : 'Exploras el valle. Regresa a la Taberna para purificar el Reloj y guardar.';
  }

  if (res.encounterEnemyId) {
    run.mode = 'combat';
    run.emote = 'alert';
    run.combat = createCombat(run.player, res.encounterEnemyId, run.corruption);
    app.lastRenderedCombatSeq = 0;
    renderAll();
    return;
  }

  if (res.eventId) {
    renderAll();
    openWorldEventModal(res.eventId);
    return;
  }

  const ambushEnemy = maybeTriggerFogAmbush(run.world, adv.tier);
  if (ambushEnemy) {
    run.mode = 'combat';
    run.emote = 'alert';
    run.combat = createCombat(run.player, ambushEnemy, run.corruption);
    app.lastRenderedCombatSeq = 0;
    run.combat.log.unshift('¡La niebla corrupta materializa un enemigo frente a ti!');
  }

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

  const adv = advanceCorruption(run.corruption, COMBAT_CORRUPTION_COST, run.player.adaptation);
  run.corruption = adv.state;
  if (adv.permadeath) {
    renderAll();
    triggerPermadeath();
    return;
  }

  let purifiedSteps = 0;
  if (rewards.purifyOnWin > 0) {
    const pur = purifyCorruption(run.corruption, rewards.purifyOnWin);
    run.corruption = pur.state;
    purifiedSteps = pur.stepsRestored;
  }

  let dropHtml = '';
  if (rewards.itemId) {
    const item = getItemData(rewards.itemId);
    const added = addItem(run.player, rewards.itemId);
    dropHtml = `
      <div class="modal-loot-box">
        ${iconImgHtml(item.icon, 'pixel-icon-lg', item.name)}
        <div style="text-align:left;">
          <div class="rarity-text-${item.rarityKey}" style="font-size:18px;">${item.name} · ${item.rarityLabel}</div>
          <div style="font-size:16px;">${added.added ? item.description : 'Inventario lleno: no pudiste recogerlo.'}</div>
          ${buildComparisonHtml(rewards.itemId, run.player.equipment, { compact: true })}
        </div>
      </div>
    `;
  }

  let keyNoticeHtml = '';
  if (rewards.dropsKey) {
    const granted = grantAreaKey(app.meta, rewards.dropsKey);
    const keyMeta = AREA_KEYS[rewards.dropsKey];
    if (keyMeta) {
      keyNoticeHtml = `<p style="color:#ffe082;margin-top:6px;">🗝 ${granted.granted ? '¡Llave obtenida!' : 'Ya posees:'} <strong>${keyMeta.name}</strong> — ${keyMeta.description}</p>`;
    }
  }

  run.emote = 'happy';
  const title = rewards.isFinalBoss
    ? '¡VICTORIA SUPREMA DE DARK ADRE!'
    : rewards.isBoss
      ? '¡JEFE DE ÁREA DERROTADO!'
      : 'VICTORIA';
  const body = `
    <p>+${rewards.gold} Oro · +${rewards.knowledge} Conocimiento${rewards.amuletHeal ? ` · +${rewards.amuletHeal} HP (Amuleto)` : ''}${rewards.amuletPenalty ? ` · -${rewards.amuletPenalty} HP (Corazón maldito)` : ''}${purifiedSteps ? ` · +${purifiedSteps} pasos (Collar)` : ''}</p>
    <p style="color:var(--text-muted);font-size:17px;">La batalla consumió ${COMBAT_CORRUPTION_COST} pasos de tu Reloj Corrupto.</p>
    ${dropHtml}
    ${keyNoticeHtml}
    ${rewards.isFinalBoss ? '<p style="color:var(--accent-gold);">Has vencido al Señor de la Niebla en la Ciudadela del Abismo. Regresa con Varek para grabar tu leyenda.</p>' : ''}
  `;

  if (rewards.isBoss && !rewards.isFinalBoss) {
    app.modalOpen = true;
    app.inventoryModalOpen = false;
    app.shopModalOpen = false;
    dom.modalOverlay.innerHTML = `
      <div class="modal-card wide">
        <div class="modal-title">${title}</div>
        <div class="modal-body">${body}</div>
        <div class="event-choices">
          <button id="boss-continue-btn" class="retro-btn primary" type="button">CONTINUAR (BUSCAR PORTÓN)</button>
          <button id="boss-tavern-btn" class="retro-btn" type="button">VOLVER A LA TABERNA</button>
        </div>
      </div>
    `;
    dom.modalOverlay.classList.remove('hidden');
    document.getElementById('boss-continue-btn')?.addEventListener('click', () => {
      soundEngine.playSfx('ui_click');
      closeModal();
      run.combat = null;
      run.mode = 'explore';
      run.message = '¡Jefe vencido! Busca el Portón Sellado cercano para avanzar a la siguiente Área.';
      renderAll();
    });
    document.getElementById('boss-tavern-btn')?.addEventListener('click', () => {
      soundEngine.playSfx('campfire');
      closeModal();
      returnToTavern('¡Victoria ante el Jefe! Habla con Varek para guardar tus llaves y mapas.');
    });
    return;
  }

  showModal(
    title,
    body,
    rewards.isBoss ? 'VOLVER A LA TABERNA' : 'CONTINUAR',
    () => {
      if (rewards.isBoss) {
        returnToTavern('¡Victoria suprema en Dark Adre! Habla con Varek para guardar tu leyenda.');
      } else {
        run.combat = null;
        run.mode = 'explore';
        run.message = 'Camino despejado. Vigila tu Reloj Corrupto y recuerda dónde está la Taberna.';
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
      soundEngine.playSfx('blocked');
      run.combat.log.push('No te quedan pociones en los espacios rápidos.');
      renderAll();
      return;
    }
    const itemId = run.player.potions[slotIdx];
    const res = useCombatPotion(run.combat, run.player, itemId, run.corruption);
    if (res.corruption) run.corruption = res.corruption;
    run.player.potions[slotIdx] = null;
    run.emote = 'happy';
    soundEngine.playSfx('potion');
    renderAll();
    return;
  }

  const prevHp = run.player.hp;
  performPlayerAction(run.combat, run.player, actionType);
  syncPlayerDerivedStats(run.player);
  const res = run.combat.lastResult || {};

  if (res.blockedByStun || res.blockedByMomentum) {
    soundEngine.playSfx('blocked');
    renderAll();
    return;
  }

  if (res.defended) {
    soundEngine.playSfx('defend');
  } else if (res.playerMissed) {
    soundEngine.playSfx('miss');
  } else if (actionType === 'finisher') {
    soundEngine.playSfx(run.player.classId === 'berserker' ? 'finisher_berserker' : 'finisher_rogue');
  } else if (res.playerDidCrit) {
    soundEngine.playSfx('crit');
  } else if (actionType === 'skill') {
    soundEngine.playSfx('skill');
  } else if (actionType === 'strong') {
    soundEngine.playSfx('attack_strong');
  } else {
    soundEngine.playSfx('attack_quick');
  }

  if (res.didRiposte) {
    setTimeout(() => soundEngine.playSfx('riposte'), Math.round(140 / app.combatSpeed));
  }
  if (res.triggeredBreak) {
    setTimeout(() => soundEngine.playSfx('guard_break'), Math.round(160 / app.combatSpeed));
  }
  if (Array.isArray(res.enemyAppliedStatuses)) {
    if (res.enemyAppliedStatuses.includes('bleed')) {
      setTimeout(() => soundEngine.playSfx('bleed'), Math.round(180 / app.combatSpeed));
    }
    if (res.enemyAppliedStatuses.includes('poison')) {
      setTimeout(() => soundEngine.playSfx('poison'), Math.round(180 / app.combatSpeed));
    }
    if (res.enemyAppliedStatuses.includes('vulnerable')) {
      setTimeout(() => soundEngine.playSfx('vulnerable'), Math.round(240 / app.combatSpeed));
    }
  }
  if (res.gainedMomentum > 0 && !res.defended && actionType !== 'quick') {
    setTimeout(() => soundEngine.playSfx('momentum_gain'), Math.round(220 / app.combatSpeed));
  }

  if (res.triggeredPhase2) {
    setTimeout(() => soundEngine.playSfx('boss_phase'), Math.round(140 / app.combatSpeed));
  }

  if (run.player.hp < prevHp) {
    run.emote = 'hurt';
    setTimeout(() => soundEngine.playSfx('player_hit'), Math.round(110 / app.combatSpeed));
    dom.portraitDock.classList.remove('portrait-hurt', 'portrait-guard');
    void dom.portraitDock.offsetWidth;
    dom.portraitDock.classList.add('portrait-hurt');
    setTimeout(() => dom.portraitDock.classList.remove('portrait-hurt'), 360);
  } else if (res.defended) {
    dom.portraitDock.classList.remove('portrait-hurt', 'portrait-guard');
    void dom.portraitDock.offsetWidth;
    dom.portraitDock.classList.add('portrait-guard');
    setTimeout(() => dom.portraitDock.classList.remove('portrait-guard'), 360);
  } else if (res.playerDidCrit) {
    run.emote = 'happy';
  }

  if (res.appliedStatus === 'poison') {
    setTimeout(() => soundEngine.playSfx('poison'), Math.round(200 / app.combatSpeed));
  } else if (res.appliedStatus === 'bleed') {
    setTimeout(() => soundEngine.playSfx('bleed'), Math.round(200 / app.combatSpeed));
  } else if (res.appliedStatus === 'stun') {
    setTimeout(() => soundEngine.playSfx('stun'), Math.round(180 / app.combatSpeed));
  }

  renderAll();

  if (run.combat.status === 'active' && run.combat.lastResult?.corruptionDrain > 0) {
    const drainAdv = advanceCorruption(
      run.corruption,
      run.combat.lastResult.corruptionDrain,
      run.player.adaptation
    );
    run.corruption = drainAdv.state;
    if (drainAdv.permadeath) {
      renderAll();
      triggerPermadeath();
      return;
    }
    renderAll();
  }

  if (run.combat.status === 'victory') {
    setTimeout(() => soundEngine.playSfx('victory'), Math.round(180 / app.combatSpeed));
    handleCombatVictory();
  } else if (run.combat.status === 'defeat') {
    run.mode = 'defeat';
    triggerPermadeath('combat', run.combat.enemy.name);
  }
}

function playDuelSfxList(duel) {
  for (let i = 0; i < (duel?.lastSfx || []).length; i += 1) {
    const sfx = duel.lastSfx[i];
    if (i === 0) soundEngine.playSfx(sfx);
    else setTimeout(() => soundEngine.playSfx(sfx), i * 110);
  }
}

function awardCardDuelVictory(duel) {
  app.meta.gold = (app.meta.gold || 0) + (duel.rewardGold || 0);
  app.meta.knowledge = (app.meta.knowledge || 0) + (duel.rewardKnowledge || 0);
  app.tavernNotice = `Ganaste en la mesa: +${duel.rewardGold} Oro y +${duel.rewardKnowledge} Conoc.`;
}

function clearEnemyTurnTimers() {
  for (const timerId of app.enemyTurnTimers || []) {
    clearTimeout(timerId);
  }
  app.enemyTurnTimers = [];
  app.enemyTurnBusy = false;
}

function scheduleEnemyTimer(fn, delayMs) {
  const id = setTimeout(() => {
    app.enemyTurnTimers = (app.enemyTurnTimers || []).filter((t) => t !== id);
    fn();
  }, delayMs);
  app.enemyTurnTimers.push(id);
}

function openCardLobby() {
  clearEnemyTurnTimers();
  app.cardDuel = null;
  app.tavernMode = 'card_lobby';
  soundEngine.playSfx('ui_click');
  renderAll();
}

function startCardDuel(opponentId) {
  clearEnemyTurnTimers();
  const opp = getCardOpponent(opponentId);
  if ((app.meta.gold || 0) < (opp.betGold || 0)) {
    soundEngine.playSfx('blocked');
    app.tavernNotice = `Necesitas ${opp.betGold} Oro para apostar en ${opp.title}.`;
    renderAll();
    return;
  }
  if (opp.betGold > 0) {
    app.meta.gold -= opp.betGold;
  }
  const stats = computePlayerStats(
    app.selectedClassId,
    app.meta.statPoints?.[app.selectedClassId],
    app.inventory.equipment
  );
  const variant = getClassVariant(app.selectedClassId, app.selectedGender);
  const displayName = (app.heroName || '').trim() || variant.defaultName;
  app.cardOpponentId = opp.id;
  app.cardDuel = createCardDuel({
    classId: app.selectedClassId,
    heroName: displayName,
    gender: app.selectedGender,
    stats,
    opponentId: opp.id,
  });
  app.lastRenderedCardSeq = -1;
  app.tavernNotice = '';
  app.tavernMode = 'card_duel';
  soundEngine.playSfx('card_draw');
  renderAll();
}

function handlePlayCard(handIndex) {
  const duel = app.cardDuel;
  if (!duel || duel.status !== 'active' || app.enemyTurnBusy || duel.turnPhase === 'enemy') return;
  const res = playCard(duel, handIndex);
  if (!res.played) {
    soundEngine.playSfx('blocked');
    return;
  }
  playDuelSfxList(duel);
  if (duel.status === 'victory') {
    awardCardDuelVictory(duel);
  }
  renderAll();
}

function handleEndCardTurn() {
  const duel = app.cardDuel;
  if (!duel || duel.status !== 'active' || app.enemyTurnBusy || duel.turnPhase === 'enemy') return;

  const startRes = beginEnemyTurn(duel);
  if (!startRes.active) {
    playDuelSfxList(duel);
    if (duel.status === 'victory') {
      awardCardDuelVictory(duel);
    }
    renderAll();
    return;
  }

  app.enemyTurnBusy = true;
  playDuelSfxList(duel);
  renderAll();

  const runNextEnemyCard = () => {
    if (!app.cardDuel || app.cardDuel !== duel || app.tavernMode !== 'card_duel' || app.screen !== 'tavern') {
      clearEnemyTurnTimers();
      return;
    }
    if (duel.status !== 'active') {
      app.enemyTurnBusy = false;
      renderAll();
      return;
    }

    const stepRes = stepEnemyCardPlay(duel);
    if (stepRes.played) {
      playDuelSfxList(duel);
      if (duel.status === 'victory') {
        awardCardDuelVictory(duel);
        app.enemyTurnBusy = false;
        renderAll();
        return;
      }
      if (duel.status === 'defeat') {
        app.enemyTurnBusy = false;
        renderAll();
        return;
      }
      renderAll();
      scheduleEnemyTimer(runNextEnemyCard, 820);
      return;
    }

    scheduleEnemyTimer(() => {
      if (!app.cardDuel || app.cardDuel !== duel || app.tavernMode !== 'card_duel' || app.screen !== 'tavern') {
        clearEnemyTurnTimers();
        return;
      }
      finishEnemyTurn(duel);
      app.enemyTurnBusy = false;
      playDuelSfxList(duel);
      renderAll();
    }, 420);
  };

  scheduleEnemyTimer(runNextEnemyCard, 620);
}

function exitCardDuelToLobby() {
  clearEnemyTurnTimers();
  app.cardDuel = null;
  app.tavernMode = 'card_lobby';
  renderAll();
}

function updateTitleCursorDom() {
  const buttons = dom.titleScreen.querySelectorAll('.title-menu-btn');
  buttons.forEach((btn, idx) => {
    const selected = idx === app.titleIndex && !btn.disabled;
    btn.classList.toggle('selected', selected);
    const cursor = btn.querySelector('.title-cursor');
    if (cursor) cursor.innerHTML = selected ? '▶' : '&nbsp;';
  });
}

function renderAll() {
  dom.crtScreen.classList.toggle('crt-enabled', app.crtEnabled);
  renderAudioControls();
  syncAudioTrack();

  if (app.screen === 'title') {
    dom.titleScreen.classList.add('active');
    dom.charselectScreen.classList.remove('active');
    dom.tavernScreen.classList.remove('active');
    dom.gameScreen.classList.remove('active');
    renderTitleScreen(
      dom.titleScreen,
      {
        savedCount: countSavedSlots(app.slots),
        selectedIndex: app.titleIndex,
        audioState: app.audio,
      },
      {
        onHoverIndex: (idx) => {
          app.titleIndex = idx;
          updateTitleCursorDom();
        },
        onActivate: handleTitleActivate,
      }
    );
    return;
  }

  dom.titleScreen.classList.remove('active');

  if (app.screen === 'charselect') {
    dom.charselectScreen.classList.add('active');
    dom.tavernScreen.classList.remove('active');
    dom.gameScreen.classList.remove('active');
    renderCharacterSelect(
      dom.charselectScreen,
      {
        meta: app.meta,
        selectedClassId: app.selectedClassId,
        selectedGender: app.selectedGender,
        heroName: app.heroName,
      },
      {
        onBackToMenu: () => {
          soundEngine.playSfx('ui_click');
          returnToTitle();
        },
        onSelectClass: (id) => {
          const prevDefault = getDefaultHeroName(app.selectedClassId, app.selectedGender);
          app.selectedClassId = id;
          if (!app.heroName.trim() || app.heroName === prevDefault) {
            app.heroName = getDefaultHeroName(id, app.selectedGender);
          }
          soundEngine.playSfx('class_select');
          renderAll();
        },
        onSelectGender: (gender) => {
          const prevDefault = getDefaultHeroName(app.selectedClassId, app.selectedGender);
          app.selectedGender = gender;
          if (!app.heroName.trim() || app.heroName === prevDefault) {
            app.heroName = getDefaultHeroName(app.selectedClassId, gender);
          }
          soundEngine.playSfx('class_select');
          renderAll();
        },
        onChangeName: (value) => {
          app.heroName = value;
        },
        onResetName: (def) => {
          app.heroName = def;
          soundEngine.playSfx('ui_click');
        },
        onConfirmTavern: () => {
          if (!app.heroName.trim()) {
            app.heroName = getDefaultHeroName(app.selectedClassId, app.selectedGender);
          }
          app.tavernMode = 'intro';
          app.tavernIntroStep = 0;
          app.tavernNotice = '';
          app.screen = 'tavern';
          soundEngine.playSfx('ui_click');
          renderAll();
        },
      }
    );
    syncScopeFocus('charselect', app.kbdFocus.scope === 'charselect');
    return;
  }

  dom.charselectScreen.classList.remove('active');

  if (app.screen === 'tavern') {
    dom.tavernScreen.classList.add('active');
    dom.gameScreen.classList.remove('active');
    if (app.tavernMode === 'card_lobby') {
      renderCardLobbyView(
        dom.tavernScreen,
        app.meta,
        {
          selectedClassId: app.selectedClassId,
          selectedGender: app.selectedGender,
          heroName: app.heroName,
          tavernNotice: app.tavernNotice,
          lobbyTab: app.cardLobbyTab,
        },
        {
          onExitToHub: () => {
            soundEngine.playSfx('ui_click');
            app.tavernMode = 'hub';
            renderAll();
          },
          onStartDuel: (opponentId) => startCardDuel(opponentId),
          onChangeLobbyTab: (tab) => {
            if (tab === app.cardLobbyTab) return;
            soundEngine.playSfx('ui_click');
            app.cardLobbyTab = tab;
            renderAll();
          },
          onInspectCard: ({ list, index }) => openCardInspector(list, index),
        }
      );
    } else if (app.tavernMode === 'card_duel' && app.cardDuel) {
      const variant = getClassVariant(app.selectedClassId, app.selectedGender);
      const isFreshCardAction = app.cardDuel.seq !== app.lastRenderedCardSeq;
      app.lastRenderedCardSeq = app.cardDuel.seq;
      renderCardDuelView(
        dom.tavernScreen,
        app.cardDuel,
        {
          heroPortrait: variant.portrait,
          heroClassTitle: variant.classTitle,
        },
        {
          onPlayCard: (idx) => handlePlayCard(idx),
          onEndTurn: () => handleEndCardTurn(),
          onForfeitDuel: () => {
            soundEngine.playSfx('ui_click');
            exitCardDuelToLobby();
          },
          onRematch: () => startCardDuel(app.cardOpponentId),
          onExitToLobby: () => {
            soundEngine.playSfx('ui_click');
            exitCardDuelToLobby();
          },
        },
        isFreshCardAction
      );
    } else {
      renderTavern(
        dom.tavernScreen,
        app.meta,
        {
          selectedClassId: app.selectedClassId,
          selectedGender: app.selectedGender,
          heroName: app.heroName,
          tavernMode: app.tavernMode,
          introStep: app.tavernIntroStep,
          tavernNotice: app.tavernNotice,
          inventory: app.inventory,
          activeAreaId: app.activeAreaId,
          unlockedWaystones: app.worlds[app.activeAreaId]
            ? getUnlockedWaystones(app.worlds[app.activeAreaId])
            : [],
        },
        app.audio,
        {
          onOpenInventory: () => openInventoryModal(null),
          onOpenShop: () => openShopModal(),
          onOpenCardLobby: () => openCardLobby(),
          onOpenFastTravel: () => openTavernFastTravelModal(),
          onSelectArea: (areaId) => {
            app.activeAreaId = areaId;
            app.tavernNotice = `Destino elegido: ${getAreaConfig(areaId).name}.`;
            soundEngine.playSfx('ui_click');
            renderAll();
          },
          onUpgradeClass: (id) => {
            const up = upgradeClass(app.meta, id);
            soundEngine.playSfx(up.upgraded ? 'upgrade' : 'blocked');
            if (up.upgraded) {
              app.tavernNotice = `Subiste a Nv.${up.newLevel} (+1 punto de estadística). Asígnalo arriba y guarda con Varek.`;
            }
            renderAll();
          },
          onAllocateStat: (id, statKey) => {
            const res = allocateStatPoint(app.meta, id, statKey);
            soundEngine.playSfx(res.allocated ? 'upgrade' : 'blocked');
            if (res.allocated) {
              app.tavernNotice = `Punto asignado. Puntos restantes: ${res.remainingPoints}.`;
            }
            renderAll();
          },
          onStartRun: () => startRun(),
          onNextIntro: () => {
            const total = getInnkeeperIntroLines({
              heroName: app.heroName,
              classTitle: getClassVariant(app.selectedClassId, app.selectedGender).classTitle,
              gender: app.selectedGender,
            }).length;
            soundEngine.playSfx('ui_click');
            if ((app.tavernIntroStep || 0) + 1 < total) {
              app.tavernIntroStep = (app.tavernIntroStep || 0) + 1;
            } else {
              app.tavernMode = 'hub';
              app.tavernIntroStep = null;
            }
            renderAll();
          },
          onSkipIntro: () => {
            soundEngine.playSfx('ui_click');
            app.tavernMode = 'hub';
            app.tavernIntroStep = null;
            renderAll();
          },
          onOpenInnkeeperMenu: () => {
            soundEngine.playSfx('ui_click');
            app.tavernMode = 'innkeeper_menu';
            renderAll();
          },
          onCloseInnkeeperMenu: () => {
            soundEngine.playSfx('ui_click');
            app.tavernMode = 'hub';
            renderAll();
          },
          onOpenSaveModal: () => {
            soundEngine.playSfx('ui_click');
            openSlotsModal('save');
          },
          onReplayIntro: () => {
            soundEngine.playSfx('ui_click');
            app.tavernMode = 'intro';
            app.tavernIntroStep = 0;
            renderAll();
          },
          onChangeCharacter: () => {
            soundEngine.playSfx('ui_click');
            app.screen = 'charselect';
            renderAll();
          },
          onBackToTitle: () => {
            soundEngine.playSfx('ui_click');
            returnToTitle();
          },
          onToggleMute: handleToggleMute,
          onToggleAudioPanel: handleToggleAudioPanel,
        }
      );
    }
    if (!app.modalOpen) {
      const sameMode = app.kbdFocus.scope === 'tavern' && app.kbdFocus.tavernMode === app.tavernMode;
      syncScopeFocus('tavern', sameMode);
      app.kbdFocus.tavernMode = app.tavernMode;
    }
    return;
  }

  dom.tavernScreen.classList.remove('active');
  dom.gameScreen.classList.add('active');

  const run = app.run;
  if (!run) return;
  const tier = getCorruptionTier(run.corruption, run.player.adaptation);

  if (dom.zoneAreaLabel) {
    dom.zoneAreaLabel.textContent = getAreaConfig(run.world.areaId || 1).shortName;
  }
  dom.zoneCoords.textContent = `${run.world.playerPos.x},${run.world.playerPos.y}`;
  dom.stageBanner.textContent = run.message;

  renderMinimap(dom.minimapCanvas, run.world, { unlockedAreas: app.meta.unlockedAreas });
  renderStatsPanel(dom.statsPanel, run.player, tier);
  renderInventoryPanel(dom.inventoryPanel, run.player, {
    onOpenInventory: (sel = null) => openInventoryModal(sel),
    onClickPotion: (idx) => {
      if (run.mode === 'combat' && run.combat?.status === 'active') {
        const itemId = run.player.potions[idx];
        if (!itemId) return;
        const res = useCombatPotion(run.combat, run.player, itemId, run.corruption);
        if (res.corruption) run.corruption = res.corruption;
        run.player.potions[idx] = null;
        soundEngine.playSfx('potion');
        renderAll();
      } else if (run.mode === 'explore') {
        const res = usePotionOutsideCombat(run, idx);
        if (res.used) {
          soundEngine.playSfx('potion');
        }
        renderAll();
      }
    },
    onShowTooltip: showTooltip,
    onMoveTooltip: moveTooltip,
    onHideTooltip: hideTooltip,
  });

  renderCorruptionWatchPanel(dom.timelinePanel, run.corruption, run.player.adaptation);
  renderPortraitDock(
    dom.portraitImg,
    dom.portraitEmote,
    dom.portraitDock,
    run.classId,
    run.gender,
    run.emote
  );

  if (run.mode === 'combat') {
    dom.exploreViewport.classList.remove('active');
    dom.combatViewport.classList.add('active');
    const isFreshAction = run.combat.eventSeq > app.lastRenderedCombatSeq;
    renderCombatView(
      dom.combatViewport,
      run,
      app.combatSpeed,
      {
        onSpeedChange: (spd) => {
          app.combatSpeed = spd;
          soundEngine.playSfx('ui_click');
          renderAll();
        },
        onCombatAction: handleCombatAction,
      },
      isFreshAction
    );
    if (isFreshAction) {
      const playerPopups = (run.combat.lastPopups || []).filter((p) => p.target === 'player');
      spawnPortraitPopups(playerPopups, app.combatSpeed);
      app.lastRenderedCombatSeq = run.combat.eventSeq;
    }
    if (run.combat.status === 'active' && !app.modalOpen) {
      const preserveCombatIdx =
        app.kbdFocus.scope === 'combat' && (run.combat.playerStatuses?.stunnedTurns || 0) === 0;
      syncScopeFocus('combat', preserveCombatIdx);
    }
  } else {
    dom.combatViewport.classList.remove('active');
    dom.exploreViewport.classList.add('active');
    renderWorldCanvas(dom.worldCanvas, run.world, tier.id, app.hoverTile, app.tick, {
      unlockedAreas: app.meta.unlockedAreas,
    });
  }
}

// Eventos de mapa y controles
dom.worldCanvas.addEventListener('mousemove', (e) => {
  if (!app.run || app.run.mode !== 'explore') return;
  app.hoverTile = screenToTile(dom.worldCanvas, e.clientX, e.clientY, app.run.world);
  const tier = getCorruptionTier(app.run.corruption, app.run.player.adaptation);
  renderWorldCanvas(dom.worldCanvas, app.run.world, tier.id, app.hoverTile, app.tick, {
    unlockedAreas: app.meta.unlockedAreas,
  });
});

dom.worldCanvas.addEventListener('mouseleave', () => {
  app.hoverTile = null;
  if (app.run && app.run.mode === 'explore') {
    const tier = getCorruptionTier(app.run.corruption, app.run.player.adaptation);
    renderWorldCanvas(dom.worldCanvas, app.run.world, tier.id, null, app.tick, {
      unlockedAreas: app.meta.unlockedAreas,
    });
  }
});

dom.minimapCanvas.addEventListener('mousemove', (e) => {
  if (!app.run || app.screen !== 'game') return;
  const tile = screenToMinimapTile(dom.minimapCanvas, e.clientX, e.clientY, app.run.world);
  const info = inspectMinimapTile(app.run.world, tile.x, tile.y, app.meta);
  if (!info) {
    hideTooltip();
    return;
  }
  dom.tooltip.innerHTML = `
    <div class="tooltip-title">${info.title}</div>
    <div class="tooltip-body">${info.subtitle}</div>
  `;
  dom.tooltip.classList.remove('hidden');
  moveTooltip(e);
});

dom.minimapCanvas.addEventListener('mouseleave', () => {
  hideTooltip();
});

dom.worldCanvas.addEventListener('click', (e) => {
  if (!app.run || app.run.mode !== 'explore') return;
  const tile = screenToTile(dom.worldCanvas, e.clientX, e.clientY, app.run.world);
  handleStepTo(tile.x, tile.y);
});

dom.btnCrt.addEventListener('click', () => {
  app.crtEnabled = !app.crtEnabled;
  soundEngine.playSfx('ui_click');
  renderAll();
});
dom.btnMute.addEventListener('click', handleToggleMute);
dom.btnAudio.addEventListener('click', handleToggleAudioPanel);
dom.popoverCloseBtn.addEventListener('click', () => {
  app.audioPanelOpen = false;
  soundEngine.playSfx('ui_click');
  renderAudioControls();
});
dom.popoverMuteBtn.addEventListener('click', handleToggleMute);
dom.sliderMusic.addEventListener('input', (e) => {
  setMusicVolume(app.audio, e.target.value);
  saveAudio(app.audio);
  soundEngine.applyVolumes(app.audio);
  dom.valMusic.textContent = `${app.audio.musicVolume}%`;
});
dom.sliderSfx.addEventListener('input', (e) => {
  setSfxVolume(app.audio, e.target.value);
  saveAudio(app.audio);
  soundEngine.applyVolumes(app.audio);
  dom.valSfx.textContent = `${app.audio.sfxVolume}%`;
});
dom.sliderSfx.addEventListener('change', () => {
  soundEngine.playSfx('ui_click');
});

function handleFirstAudioUnlock() {
  soundEngine.unlock().then((ok) => {
    if (ok) syncAudioTrack();
  });
}

window.addEventListener('pointerdown', handleFirstAudioUnlock, { once: true });
window.addEventListener('keydown', handleFirstAudioUnlock, { once: true });

function getScopeRoot(scope) {
  if (scope === 'modal') return dom.modalOverlay;
  if (scope === 'tavern') return dom.tavernScreen;
  if (scope === 'charselect') return dom.charselectScreen;
  if (scope === 'combat') return dom.combatViewport;
  return null;
}

function getFocusableElements(scope) {
  const root = getScopeRoot(scope);
  if (!root) return [];
  if (scope === 'modal' && app.inventoryModalOpen) {
    return Array.from(root.querySelectorAll('button.inv-slot.modal-slot, button.retro-btn:not(:disabled)'));
  }
  if (scope === 'tavern') {
    return Array.from(
      root.querySelectorAll(
        'button.area-pill:not(:disabled), button.card-lobby-tab:not(:disabled), button.card-deck-mini:not(:disabled), button.card-item:not(:disabled), button.retro-btn:not(:disabled)'
      )
    );
  }
  if (scope === 'combat') {
    return Array.from(root.querySelectorAll('button.combat-btn:not(:disabled)'));
  }
  return Array.from(root.querySelectorAll('button.retro-btn:not(:disabled)'));
}

function getElementFocusAnchor(el) {
  if (!el) return null;
  if (el.dataset?.action) {
    return `combat:${el.dataset.action}`;
  }
  if (el.dataset?.invContainer) {
    return `slot:${el.dataset.invContainer}:${el.dataset.invKey}`;
  }
  if (el.dataset?.invAct) {
    return `act:${el.dataset.invAct}:${el.dataset.quickSlot || ''}`;
  }
  if (el.dataset?.csClass) {
    return `cs-class:${el.dataset.csClass}`;
  }
  if (el.dataset?.csGender) {
    return `cs-gender:${el.dataset.csGender}`;
  }
  if (el.dataset?.cardIndex !== undefined) {
    return `card:${el.dataset.cardIndex}`;
  }
  if (el.dataset?.cardOpponent) {
    return `card-opp:${el.dataset.cardOpponent}`;
  }
  if (el.dataset?.cardLobbyTab) {
    return `card-tab:${el.dataset.cardLobbyTab}`;
  }
  if (el.dataset?.inspectCardIdx !== undefined) {
    return `card-mini:${app.cardLobbyTab}:${el.dataset.inspectCardIdx}`;
  }
  if (el.id) return `id:${el.id}`;
  return null;
}

function getSlotLocFromEl(el) {
  if (!el?.dataset?.invContainer) return null;
  const container = el.dataset.invContainer;
  const rawKey = el.dataset.invKey;
  return {
    container,
    key: container === 'equipment' ? rawKey : Number(rawKey),
  };
}

function focusInventoryActionsPanel() {
  const els = getFocusableElements('modal');
  if (!els.length) return false;
  let actIdx = els.findIndex((el) => el.dataset?.invAct && el.classList.contains('primary'));
  if (actIdx === -1) actIdx = els.findIndex((el) => Boolean(el.dataset?.invAct));
  if (actIdx === -1) actIdx = els.findIndex((el) => el.id === 'inv-open-shop-btn');
  if (actIdx === -1) actIdx = els.findIndex((el) => el.id === 'inv-modal-close-btn');
  if (actIdx === -1) return false;
  applyKbdFocus('modal', actIdx);
  return true;
}

function focusInventorySelectionSlot() {
  const els = getFocusableElements('modal');
  if (!els.length) return false;
  let slotIdx = -1;
  if (app.inventorySelection) {
    const selAnchor = `slot:${app.inventorySelection.container}:${app.inventorySelection.key}`;
    slotIdx = els.findIndex((el) => getElementFocusAnchor(el) === selAnchor);
  }
  if (slotIdx === -1) {
    slotIdx = els.findIndex((el) => el.classList.contains('inv-slot') && el.classList.contains('filled'));
  }
  if (slotIdx === -1) {
    slotIdx = els.findIndex((el) => el.classList.contains('inv-slot'));
  }
  if (slotIdx === -1) return false;
  applyKbdFocus('modal', slotIdx);
  return true;
}

function getDefaultScopeFocusIndex(scope, els) {
  if (!els.length) return -1;
  if (scope === 'modal' && app.inventoryModalOpen) {
    if (app.inventorySelection) {
      const selAnchor = `slot:${app.inventorySelection.container}:${app.inventorySelection.key}`;
      const selIdx = els.findIndex((el) => getElementFocusAnchor(el) === selAnchor);
      if (selIdx !== -1) return selIdx;
    }
    const filledIdx = els.findIndex((el) => el.classList.contains('inv-slot') && el.classList.contains('filled'));
    if (filledIdx !== -1) return filledIdx;
    const closeIdx = els.findIndex((el) => el.id === 'inv-modal-close-btn');
    if (closeIdx !== -1) return closeIdx;
  }
  if (scope === 'modal' && app.cardInspectorOpen) {
    const flipIdx = els.findIndex((el) => el.id === 'card-inspector-flip-btn');
    if (flipIdx !== -1) return flipIdx;
  }
  if (scope === 'tavern') {
    if (app.tavernMode === 'intro') {
      const nextIdx = els.findIndex((el) => el.id === 'intro-next-btn');
      if (nextIdx !== -1) return nextIdx;
    }
    if (app.tavernMode === 'card_lobby') {
      const oppIdx = els.findIndex((el) => Boolean(el.dataset?.cardOpponent));
      if (oppIdx !== -1) return oppIdx;
    }
    if (app.tavernMode === 'card_duel') {
      if (app.cardDuel?.status !== 'active') {
        const rematchIdx = els.findIndex((el) => el.id === 'card-rematch-btn');
        if (rematchIdx !== -1) return rematchIdx;
        const exitIdx = els.findIndex((el) => el.id === 'card-exit-btn');
        if (exitIdx !== -1) return exitIdx;
      }
      const cardIdx = els.findIndex((el) => el.dataset?.cardIndex !== undefined);
      if (cardIdx !== -1) return cardIdx;
      const endTurnIdx = els.findIndex((el) => el.id === 'card-end-turn-btn');
      if (endTurnIdx !== -1) return endTurnIdx;
    }
    const allocIdx = els.findIndex((el) => el.classList.contains('stat-alloc-btn'));
    if (allocIdx !== -1) return allocIdx;
    const startIdx = els.findIndex((el) => el.id === 'btn-start-run');
    if (startIdx !== -1) return startIdx;
  } else if (scope === 'charselect') {
    const activeClassIdx = els.findIndex((el) => el.dataset?.csClass && el.classList.contains('primary'));
    if (activeClassIdx !== -1) return activeClassIdx;
    const firstClassIdx = els.findIndex((el) => Boolean(el.dataset?.csClass));
    if (firstClassIdx !== -1) return firstClassIdx;
    const enterIdx = els.findIndex((el) => el.id === 'cs-enter-tavern');
    if (enterIdx !== -1) return enterIdx;
  } else if (scope === 'combat') {
    if ((app.run?.combat?.playerStatuses?.stunnedTurns || 0) > 0) {
      const defendIdx = els.findIndex((el) => el.dataset.action === 'defend');
      if (defendIdx !== -1) return defendIdx;
    }
    const quickIdx = els.findIndex((el) => el.dataset.action === 'quick');
    if (quickIdx !== -1) return quickIdx;
  }
  return getInitialModalFocusIndex(
    els.map((el) => ({
      isPrimary: el.classList.contains('primary'),
      disabled: el.disabled,
    }))
  );
}

function applyKbdFocus(scope, nextIndex, { scroll = true, previewMochila = false } = {}) {
  const root = getScopeRoot(scope);
  if (!root) return null;
  root.querySelectorAll('.kbd-active').forEach((el) => el.classList.remove('kbd-active'));
  const els = getFocusableElements(scope);
  if (els.length === 0) {
    app.kbdFocus = { scope, index: -1, anchor: null };
    return null;
  }
  let idx = nextIndex;
  if (!Number.isFinite(idx) || idx < 0 || idx >= els.length) {
    idx = getDefaultScopeFocusIndex(scope, els);
  }
  if (idx < 0 || idx >= els.length) idx = 0;
  const target = els[idx];
  const anchor = getElementFocusAnchor(target);
  target.classList.add('kbd-active');
  app.kbdFocus = {
    ...app.kbdFocus,
    scope,
    index: idx,
    anchor,
  };
  if (scroll && !(scope === 'tavern' && app.tavernMode === 'card_duel') && typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ block: 'nearest' });
  }
  if (
    previewMochila &&
    scope === 'modal' &&
    app.inventoryModalOpen &&
    target.classList.contains('inv-slot') &&
    target.classList.contains('filled')
  ) {
    const loc = getSlotLocFromEl(target);
    const same =
      app.inventorySelection &&
      app.inventorySelection.container === loc?.container &&
      String(app.inventorySelection.key) === String(loc?.key);
    if (loc && !same) {
      app.inventorySelection = loc;
      app.inventoryStatusMsg = '';
      renderInventoryModalOverlay();
    }
  }
  return target;
}

function syncScopeFocus(scope, preserveIndex = false) {
  const els = getFocusableElements(scope);
  if (!els.length) {
    app.kbdFocus = { scope, index: -1, anchor: null };
    return;
  }
  let nextIdx = -1;
  if (preserveIndex && app.kbdFocus.scope === scope) {
    if (app.kbdFocus.anchor) {
      nextIdx = els.findIndex((el) => getElementFocusAnchor(el) === app.kbdFocus.anchor);
    }
    const lostMochilaAction =
      scope === 'modal' && app.inventoryModalOpen && String(app.kbdFocus.anchor || '').startsWith('act:');
    const lostCombatAction =
      scope === 'combat' && String(app.kbdFocus.anchor || '').startsWith('combat:');
    const cardDuelFinished =
      scope === 'tavern' && app.tavernMode === 'card_duel' && app.cardDuel?.status !== 'active';
    const lostCardChoice =
      scope === 'tavern' &&
      app.tavernMode === 'card_duel' &&
      String(app.kbdFocus.anchor || '').startsWith('card:') &&
      !els.some((el) => el.dataset?.cardIndex !== undefined);
    if (
      nextIdx === -1 &&
      !lostMochilaAction &&
      !lostCombatAction &&
      !cardDuelFinished &&
      !lostCardChoice &&
      app.kbdFocus.index >= 0
    ) {
      nextIdx = Math.min(app.kbdFocus.index, els.length - 1);
    }
  }
  applyKbdFocus(scope, nextIdx, { scroll: false });
}

function moveOrConfirmScope(scope, action) {
  const els = getFocusableElements(scope);
  if (!els.length) return false;
  if (action === 'up' || action === 'left' || action === 'down' || action === 'right') {
    const cur = app.kbdFocus.scope === scope ? app.kbdFocus.index : -1;
    let nextIdx;
    if (cur >= 0 && cur < els.length) {
      const rects = els.map((el) => el.getBoundingClientRect());
      nextIdx = findSpatialNavTargetIndex(rects, cur, action, {
        allowCrossRowHorizontal: scope !== 'combat',
      });
    } else {
      const delta = action === 'up' || action === 'left' ? -1 : 1;
      nextIdx = getNextModalFocusIndex(els.length, cur, delta);
    }
    if (nextIdx !== cur) {
      applyKbdFocus(scope, nextIdx, { previewMochila: true });
      soundEngine.playSfx('ui_click');
    }
    return true;
  }
  if (action === 'confirm') {
    const activeBtn =
      app.kbdFocus.scope === scope && app.kbdFocus.index >= 0 && app.kbdFocus.index < els.length
        ? els[app.kbdFocus.index]
        : applyKbdFocus(scope, -1, { scroll: false });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    if (scope === 'modal' && app.inventoryModalOpen && activeBtn?.classList.contains('inv-slot')) {
      if (activeBtn.classList.contains('filled')) {
        const loc = getSlotLocFromEl(activeBtn);
        const same =
          app.inventorySelection &&
          app.inventorySelection.container === loc?.container &&
          String(app.inventorySelection.key) === String(loc?.key);
        if (loc && !same) {
          app.inventorySelection = loc;
          app.inventoryStatusMsg = '';
          renderInventoryModalOverlay();
        }
        if (!focusInventoryActionsPanel()) {
          activeBtn.click();
        } else {
          soundEngine.playSfx('ui_click');
        }
      } else {
        soundEngine.playSfx('blocked');
      }
      return true;
    }
    activeBtn?.click();
    return true;
  }
  return false;
}

function handleUnifiedAction(action) {
  if (action === 'inventory') {
    if (app.inventoryModalOpen) {
      soundEngine.playSfx('ui_click');
      closeInventoryModal();
      renderAll();
      return true;
    }
    if (app.cardInspectorOpen) {
      closeCardInspector();
      return true;
    }
    if (app.shopModalOpen) {
      app.shopModalOpen = false;
      app.shopStatusMsg = '';
      openInventoryModal(null);
      return true;
    }
    if (!app.modalOpen) {
      const canOpenInTavern =
        app.screen === 'tavern' && (app.tavernMode === 'hub' || app.tavernMode === 'innkeeper_menu');
      const canOpenInGame =
        app.screen === 'game' &&
        app.run &&
        (app.run.mode === 'explore' ||
          (app.run.mode === 'combat' && app.run.combat?.status === 'active'));
      if (canOpenInTavern || canOpenInGame) {
        openInventoryModal(null);
        return true;
      }
    }
    return false;
  }

  if (action === 'cancel') {
    if (app.inventoryModalOpen) {
      const els = getFocusableElements('modal');
      const activeEl =
        app.kbdFocus.scope === 'modal' && app.kbdFocus.index >= 0
          ? els[app.kbdFocus.index]
          : null;
      if (activeEl?.dataset?.invAct && focusInventorySelectionSlot()) {
        soundEngine.playSfx('ui_click');
        return true;
      }
      soundEngine.playSfx('ui_click');
      closeInventoryModal();
      renderAll();
      return true;
    }
    if (app.cardInspectorOpen) {
      closeCardInspector();
      return true;
    }
    if (app.shopModalOpen) {
      soundEngine.playSfx('ui_click');
      app.shopModalOpen = false;
      app.shopStatusMsg = '';
      closeModal();
      renderAll();
      return true;
    }
    if (app.modalOpen && (!app.run || app.run.mode !== 'combat' || document.getElementById('help-close-btn'))) {
      soundEngine.playSfx('ui_click');
      closeModal();
      renderAll();
      return true;
    }
    if (app.audioPanelOpen) {
      app.audioPanelOpen = false;
      renderAudioControls();
      return true;
    }
    if (app.screen === 'tavern' && app.tavernMode === 'innkeeper_menu') {
      soundEngine.playSfx('ui_click');
      app.tavernMode = 'hub';
      renderAll();
      return true;
    }
    if (app.screen === 'tavern' && app.tavernMode === 'intro') {
      soundEngine.playSfx('ui_click');
      app.tavernMode = 'hub';
      app.tavernIntroStep = null;
      renderAll();
      return true;
    }
    if (app.screen === 'tavern' && app.tavernMode === 'card_duel') {
      soundEngine.playSfx('ui_click');
      exitCardDuelToLobby();
      return true;
    }
    if (app.screen === 'tavern' && app.tavernMode === 'card_lobby') {
      soundEngine.playSfx('ui_click');
      app.tavernMode = 'hub';
      renderAll();
      return true;
    }
    if (app.screen === 'charselect' && !app.modalOpen) {
      soundEngine.playSfx('ui_click');
      returnToTitle();
      return true;
    }
    return false;
  }

  if (action === 'help') {
    const helpBtn = document.getElementById('help-close-btn');
    if (app.modalOpen && helpBtn) {
      helpBtn.click();
      return true;
    }
    if (!app.modalOpen) {
      soundEngine.playSfx('ui_click');
      openHelpModal();
      return true;
    }
    return false;
  }

  if (app.modalOpen) {
    if (app.cardInspectorOpen) {
      if (action === 'left' || action === 'shoulderLeft') {
        stepCardInspector(-1);
        return true;
      }
      if (action === 'right' || action === 'shoulderRight') {
        stepCardInspector(1);
        return true;
      }
      if (action === 'up') {
        app.cardInspectorController?.nudge(18, 0);
        return true;
      }
      if (action === 'down') {
        app.cardInspectorController?.nudge(-18, 0);
        return true;
      }
      if (action === 'quickAction' || action === 'confirm') {
        app.cardInspectorController?.flip();
        soundEngine.playSfx('ui_click');
        return true;
      }
      return false;
    }
    if (app.inventoryModalOpen) {
      if (action === 'quickAction') {
        const els = getFocusableElements('modal');
        const activeEl =
          app.kbdFocus.scope === 'modal' && app.kbdFocus.index >= 0
            ? els[app.kbdFocus.index]
            : null;
        let slotEl = activeEl?.classList?.contains('inv-slot') ? activeEl : null;
        if (!slotEl && app.inventorySelection) {
          slotEl = dom.modalOverlay.querySelector(
            `[data-inv-container="${app.inventorySelection.container}"][data-inv-key="${app.inventorySelection.key}"]`
          );
        }
        if (slotEl && slotEl.classList.contains('filled')) {
          const prevLoc = getSlotLocFromEl(slotEl);
          slotEl.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
          if (prevLoc) {
            app.kbdFocus.anchor = `slot:${prevLoc.container}:${prevLoc.key}`;
            syncScopeFocus('modal', true);
          }
          return true;
        }
        soundEngine.playSfx('blocked');
        return true;
      }
      if (action === 'shoulderLeft' || action === 'shoulderRight') {
        const els = getFocusableElements('modal');
        const activeEl =
          app.kbdFocus.scope === 'modal' && app.kbdFocus.index >= 0
            ? els[app.kbdFocus.index]
            : null;
        if (activeEl?.dataset?.invAct) {
          focusInventorySelectionSlot();
        } else {
          focusInventoryActionsPanel();
        }
        soundEngine.playSfx('ui_click');
        return true;
      }
    }
    return moveOrConfirmScope('modal', action);
  }

  if (app.screen === 'title') {
    const disabledIds = hasAnySavedSlot(app.slots) ? [] : ['load_game'];
    if (action === 'up') {
      app.titleIndex = moveMenuSelection(TITLE_MENU_ITEMS, app.titleIndex, -1, disabledIds);
      soundEngine.playSfx('ui_click');
      updateTitleCursorDom();
      return true;
    }
    if (action === 'down') {
      app.titleIndex = moveMenuSelection(TITLE_MENU_ITEMS, app.titleIndex, 1, disabledIds);
      soundEngine.playSfx('ui_click');
      updateTitleCursorDom();
      return true;
    }
    if (action === 'left' || action === 'right') {
      return true;
    }
    if (action === 'confirm') {
      handleTitleActivate(TITLE_MENU_ITEMS[app.titleIndex]);
      return true;
    }
    return false;
  }

  if (app.screen === 'charselect') {
    return moveOrConfirmScope('charselect', action);
  }

  if (app.screen === 'tavern') {
    if (
      app.tavernMode === 'card_duel' &&
      app.cardDuel?.status === 'active' &&
      (action === 'quickAction' || action === 'shoulderRight')
    ) {
      handleEndCardTurn();
      return true;
    }
    return moveOrConfirmScope('tavern', action);
  }

  if (!app.run || app.screen !== 'game') return false;

  if (app.run.mode === 'explore') {
    const { x, y } = app.run.world.playerPos;
    if (action === 'up') { handleStepTo(x, y - 1); return true; }
    if (action === 'down') { handleStepTo(x, y + 1); return true; }
    if (action === 'left') { handleStepTo(x - 1, y); return true; }
    if (action === 'right') { handleStepTo(x + 1, y); return true; }
    if (action === 'shoulderLeft' || action === 'shoulderRight') {
      const slotIdx = action === 'shoulderLeft' ? 0 : 1;
      const res = usePotionOutsideCombat(app.run, slotIdx);
      soundEngine.playSfx(res.used ? 'potion' : 'blocked');
      renderAll();
      return true;
    }
    return false;
  }

  if (app.run.mode === 'combat') {
    if (action === 'shoulderRight') {
      app.combatSpeed = app.combatSpeed === 1 ? 2 : 1;
      soundEngine.playSfx('ui_click');
      renderAll();
      return true;
    }
    return moveOrConfirmScope('combat', action);
  }

  return false;
}

let modalObserverWasOpen = false;
const modalFocusObserver = new MutationObserver(() => {
  const isOpen = !dom.modalOverlay.classList.contains('hidden');
  if (isOpen) {
    const preserve = modalObserverWasOpen && (app.inventoryModalOpen || app.shopModalOpen || app.cardInspectorOpen);
    queueMicrotask(() => {
      if (!dom.modalOverlay.classList.contains('hidden')) {
        syncScopeFocus('modal', preserve);
      }
    });
  } else if (app.kbdFocus.scope === 'modal') {
    app.kbdFocus = { scope: null, index: -1 };
  }
  modalObserverWasOpen = isOpen;
});
modalFocusObserver.observe(dom.modalOverlay, {
  childList: true,
  attributes: true,
  attributeFilter: ['class'],
});

for (const [scopeName, rootEl] of [
  ['modal', dom.modalOverlay],
  ['tavern', dom.tavernScreen],
  ['charselect', dom.charselectScreen],
  ['combat', dom.combatViewport],
]) {
  rootEl.addEventListener('mouseover', (e) => {
    const btn = e.target?.closest?.('button.retro-btn, button.area-pill, button.card-item, button.inv-slot.modal-slot, button.combat-btn');
    if (!btn || btn.disabled) return;
    const els = getFocusableElements(scopeName);
    const idx = els.indexOf(btn);
    if (idx !== -1) {
      applyKbdFocus(scopeName, idx, { scroll: false });
    }
  });
}

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') {
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      document.activeElement.blur();
      if (app.screen === 'charselect' && !app.modalOpen) {
        syncScopeFocus('charselect', false);
      }
    }
    return;
  }

  const key = e.key.toLowerCase();
  if (key === 'c') {
    app.crtEnabled = !app.crtEnabled;
    soundEngine.playSfx('ui_click');
    renderAll();
    return;
  }
  if (key === 'm') {
    handleToggleMute();
    return;
  }
  if (key === 'i') {
    handleUnifiedAction('inventory');
    return;
  }
  if (key === 'escape') {
    handleUnifiedAction('cancel');
    return;
  }
  if (key === 'h') {
    handleUnifiedAction('help');
    return;
  }

  if (app.modalOpen && app.cardInspectorOpen) {
    if (key === 'arrowleft') {
      e.preventDefault();
      stepCardInspector(-1);
      return;
    }
    if (key === 'arrowright') {
      e.preventDefault();
      stepCardInspector(1);
      return;
    }
    if (key === 'w' || key === 'arrowup') {
      e.preventDefault();
      app.cardInspectorController?.nudge(18, 0);
      return;
    }
    if (key === 's' || key === 'arrowdown') {
      e.preventDefault();
      app.cardInspectorController?.nudge(-18, 0);
      return;
    }
    if (key === 'a') {
      e.preventDefault();
      app.cardInspectorController?.nudge(0, -28);
      return;
    }
    if (key === 'd') {
      e.preventDefault();
      app.cardInspectorController?.nudge(0, 28);
      return;
    }
    if (key === 'f' || isModalConfirmKey(key)) {
      e.preventDefault();
      app.cardInspectorController?.flip();
      soundEngine.playSfx('ui_click');
      return;
    }
    if (key === 'r') {
      e.preventDefault();
      app.cardInspectorController?.reset();
      soundEngine.playSfx('ui_click');
      return;
    }
  }

  const navDelta = getModalNavDelta(key);
  if (navDelta !== 0) {
    e.preventDefault();
    const dir =
      key === 'w' || key === 'arrowup'
        ? 'up'
        : key === 's' || key === 'arrowdown'
          ? 'down'
          : key === 'a' || key === 'arrowleft'
            ? 'left'
            : 'right';
    handleUnifiedAction(dir);
    return;
  }

  if (isModalConfirmKey(key)) {
    e.preventDefault();
    handleUnifiedAction('confirm');
    return;
  }

  if (app.modalOpen && app.inventoryModalOpen) {
    if (key === 'e') {
      e.preventDefault();
      handleUnifiedAction('quickAction');
      return;
    }
    if (key === 'tab') {
      e.preventDefault();
      handleUnifiedAction('shoulderRight');
      return;
    }
  }

  if (!app.modalOpen && app.screen === 'tavern' && app.tavernMode === 'card_duel' && app.cardDuel?.status === 'active') {
    if (app.enemyTurnBusy || app.cardDuel.turnPhase === 'enemy') {
      return;
    }
    if (key >= '1' && key <= '5') {
      const idx = Number(key) - 1;
      if (idx < app.cardDuel.hand.length) {
        e.preventDefault();
        handlePlayCard(idx);
      }
      return;
    }
    if (key === 'e' || key === 'tab') {
      e.preventDefault();
      handleEndCardTurn();
      return;
    }
  }

  if (app.modalOpen || !app.run || app.screen !== 'game') return;

  if (app.run.mode === 'explore') {
    if (key === '1') handleUnifiedAction('shoulderLeft');
    else if (key === '2') handleUnifiedAction('shoulderRight');
  } else if (app.run.mode === 'combat') {
    if (key === '1') handleCombatAction('quick');
    else if (key === '2') handleCombatAction('strong');
    else if (key === '3') handleCombatAction('defend');
    else if (key === '4') handleCombatAction('skill');
    else if (key === '5') handleCombatAction('finisher');
    else if (key === '6') handleCombatAction('potion');
    else if (key === 'tab') {
      e.preventDefault();
      handleUnifiedAction('shoulderRight');
    }
  }
});

let gamepadAudioUnlocked = false;
const gamepadController = createGamepadController({
  onAction: (action) => {
    if (!gamepadAudioUnlocked) {
      gamepadAudioUnlocked = true;
      handleFirstAudioUnlock();
    }
    handleUnifiedAction(action);
  },
  onConnectionChange: (connected) => {
    dom.gamepadBadge?.classList.toggle('hidden', !connected);
  },
});
gamepadController.start();

setInterval(() => {
  app.tick = (app.tick + 1) % 2;
  if (app.screen === 'game' && app.run && app.run.mode === 'explore') {
    const tier = getCorruptionTier(app.run.corruption, app.run.player.adaptation);
    renderWorldCanvas(dom.worldCanvas, app.run.world, tier.id, app.hoverTile, app.tick, {
      unlockedAreas: app.meta.unlockedAreas,
    });
  }
}, 550);

renderAll();
