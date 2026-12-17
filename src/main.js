import {
  createAudioState,
  resolveTrackForContext,
  setMusicVolume,
  setSfxVolume,
  toggleMusicMode,
  toggleMute,
} from './audio/audioState.js';
import { createSoundEngine } from './audio/soundEngine.js';
import { getBiomeAt } from './data/areas.js';
import {
  CAMPFIRE_BLESSINGS,
  CARD_SHOP_PACKS,
  CARD_SHOP_SINGLES,
  getCampfireBlessing,
  getCardData,
  getCardOpponent,
  rollCardPackChoices,
} from './data/cards.js';
import { CLASSES, getClassVariant, getDefaultHeroName } from './data/classes.js';
import { ENEMIES } from './data/enemies.js';
import { WORLD_EVENTS, resolveEventChoiceDetailed } from './data/events.js';
import { TAVERN_SHOP_STOCK, getItemData } from './data/items.js';
import { getInnkeeperIntroLines } from './data/tavernLore.js';
import {
  beginEnemyTurn,
  computeWorldCardRewards,
  createCardDuel,
  finishEnemyTurn,
  playCard,
  stepEnemyCardPlay,
} from './engine/cardCombat.js';
import { useCombatPotion } from './engine/combat.js';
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
  MAX_CARD_COPIES,
  MAX_DECK_SIZE,
  MIN_DECK_SIZE,
  SHRINE_PURGE_GOLD_REWARD,
  SHRINE_PURGE_KNOWLEDGE_REWARD,
  addCardToCollection,
  addCardToDeck,
  addItem,
  allocateStatPoint,
  buyCardPack,
  buyCardSingle,
  buyShopItem,
  computePlayerStats,
  createInitialInventory,
  createMetaState,
  createRunState,
  discardBackpackItem,
  discardQuickPotion,
  equipFromBackpack,
  extractInventoryFromPlayer,
  getActiveDeck,
  getCardCollectionCounts,
  getUpgradeCost,
  moveInventorySlot,
  movePotionToQuickSlot,
  moveQuickSlotToBackpack,
  recordBossDefeated,
  removeCardFromDeck,
  resetDeckToStarter,
  sellItemFromInventory,
  setActiveDeck,
  sortBackpack,
  syncPlayerDerivedStats,
  transmuteCardInDeck,
  unequipItem,
  upgradeClass,
  upgradeWeaponInInventory,
  usePotionOutsideCombat,
} from './engine/state.js';
import {
  SHRINE_GOLD_REWARD,
  SHRINE_HEAL_RATIO,
  WAYSTONE_TRAVEL_COST,
  WORLD_LAYOUT_VERSION,
  activateWatchtower,
  clearTileEnemy,
  createWorld,
  getExplorationVisionRadius,
  getUnlockedWaystones,
  inspectMinimapTile,
  isWalkable,
  markCampfireUsed,
  markEventResolved,
  markShrineUsed,
  movePlayer,
  teleportPlayer,
  unlockWaystone,
} from './engine/world.js';
import { renderCharacterSelect } from './ui/characterSelectView.js';
import { renderCardDuelView, renderCardInspectorModal, renderCardLobbyView } from './ui/cardCombatView.js';
import { renderCardPackModal } from './ui/cardPackModalView.js';
import { renderCombatView } from './ui/combatView.js';
import { renderDeckBuilderModal } from './ui/deckBuilderModalView.js';
import { createGamepadController } from './input/gamepadController.js';
import {
  renderExplorationCompassPanel,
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
  resolveCardDuelFocusIndex,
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
  deckModalOpen: false,
  deckModalFilter: 'all',
  deckModalStatusMsg: '',
  deckDraft: null,
  cardPackModalOpen: false,
  cardPackController: null,
  heroModalOpen: false,
  shopModalOpen: false,
  shopTab: 'cards',
  shopStatusMsg: '',
  cardInspectorOpen: false,
  cardInspectorList: [],
  cardInspectorIndex: 0,
  cardInspectorSource: 'MI MAZO',
  cardInspectorController: null,
  cardInspectorReturnAnchor: null,
  cardInspectorReturnToDeck: false,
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
  app.deckModalOpen = false;
  if (!app.cardInspectorReturnToDeck) {
    app.deckDraft = null;
  }
  app.cardPackModalOpen = false;
  app.cardPackController?.destroy?.();
  app.cardPackController = null;
  app.heroModalOpen = false;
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
  const returnToDeck = Boolean(app.cardInspectorReturnToDeck);
  app.cardInspectorReturnAnchor = null;
  app.cardInspectorReturnToDeck = false;
  soundEngine.playSfx('ui_click');
  closeModal();
  if (returnToDeck) {
    openDeckBuilderModal();
    return;
  }
  if (app.screen === 'tavern' && app.tavernMode === 'card_lobby') {
    app.kbdFocus = { scope: 'tavern', index: -1, anchor: returnAnchor };
    syncScopeFocus('tavern', Boolean(returnAnchor));
  }
}

function tryCloseDeckBuilder() {
  const draft = Array.isArray(app.deckDraft)
    ? app.deckDraft
    : getActiveDeck(app.meta, app.selectedClassId);
  if (draft.length < MIN_DECK_SIZE) {
    soundEngine.playSfx('blocked');
    const missing = MIN_DECK_SIZE - draft.length;
    app.deckModalStatusMsg = `Faltan ${missing} carta(s) para salir (mín. ${MIN_DECK_SIZE}).`;
    renderDeckBuilderOverlay();
    return false;
  }
  setActiveDeck(app.meta, app.selectedClassId, draft);
  app.deckDraft = null;
  soundEngine.playSfx('ui_click');
  closeModal();
  renderAll();
  return true;
}

function renderDeckBuilderOverlay() {
  if (!app.deckModalOpen) return;
  if (!Array.isArray(app.deckDraft)) {
    app.deckDraft = [...getActiveDeck(app.meta, app.selectedClassId)];
  }
  const variant = getClassVariant(app.selectedClassId, app.selectedGender);
  const displayName = (app.heroName || '').trim() || variant.defaultName;
  const collectionCounts = getCardCollectionCounts(app.meta);

  renderDeckBuilderModal(
    dom.modalOverlay,
    {
      heroName: displayName,
      classTitle: variant.classTitle,
      classId: app.selectedClassId,
      activeDeck: app.deckDraft,
      collection: collectionCounts,
      filter: app.deckModalFilter || 'all',
      statusMsg: app.deckModalStatusMsg || '',
    },
    {
      onClose: () => {
        tryCloseDeckBuilder();
      },
      onClearDeck: () => {
        app.deckDraft = [];
        app.deckModalStatusMsg = `Mazo vaciado (0/${MAX_DECK_SIZE}). Elige al menos ${MIN_DECK_SIZE} cartas para salir.`;
        soundEngine.playSfx('ui_click');
        renderDeckBuilderOverlay();
      },
      onResetDeck: () => {
        resetDeckToStarter(app.meta, app.selectedClassId);
        app.deckDraft = [...getActiveDeck(app.meta, app.selectedClassId)];
        app.deckModalStatusMsg = `Mazo restaurado a su composición base (${app.deckDraft.length} cartas).`;
        soundEngine.playSfx('upgrade');
        renderAll();
        renderDeckBuilderOverlay();
      },
      onChangeFilter: (filter) => {
        app.deckModalFilter = filter;
        soundEngine.playSfx('ui_click');
        renderDeckBuilderOverlay();
      },
      onAddCard: (cardId) => {
        const draft = app.deckDraft;
        const owned = Math.max(0, Number(collectionCounts[cardId]) || 0);
        const inDeck = draft.filter((id) => id === cardId).length;
        if (draft.length >= MAX_DECK_SIZE) {
          soundEngine.playSfx('blocked');
          app.deckModalStatusMsg = `El mazo alcanzó el máximo de ${MAX_DECK_SIZE} cartas.`;
        } else if (inDeck >= MAX_CARD_COPIES) {
          soundEngine.playSfx('blocked');
          app.deckModalStatusMsg = `Máximo ${MAX_CARD_COPIES} copias de la misma carta en el mazo.`;
        } else if (inDeck >= owned) {
          soundEngine.playSfx('blocked');
          app.deckModalStatusMsg = 'No tienes más copias libres en tu colección.';
        } else {
          draft.push(cardId);
          if (draft.length >= MIN_DECK_SIZE) {
            setActiveDeck(app.meta, app.selectedClassId, draft);
          }
          soundEngine.playSfx('equip');
          app.deckModalStatusMsg = `Carta añadida (${draft.length}/${MAX_DECK_SIZE}).`;
        }
        renderAll();
        renderDeckBuilderOverlay();
      },
      onRemoveCard: (cardId) => {
        const draft = app.deckDraft;
        const idx = draft.lastIndexOf(cardId);
        if (idx === -1) {
          soundEngine.playSfx('blocked');
          return;
        }
        draft.splice(idx, 1);
        if (draft.length >= MIN_DECK_SIZE) {
          setActiveDeck(app.meta, app.selectedClassId, draft);
          app.deckModalStatusMsg = `Carta retirada (${draft.length}/${MAX_DECK_SIZE}).`;
        } else {
          const missing = MIN_DECK_SIZE - draft.length;
          app.deckModalStatusMsg = `Faltan ${missing} carta(s) para el mínimo (${MIN_DECK_SIZE}).`;
        }
        soundEngine.playSfx('ui_click');
        renderAll();
        renderDeckBuilderOverlay();
      },
      onInspectCard: (cardId) => {
        app.deckModalOpen = false;
        app.cardInspectorReturnToDeck = true;
        openCardInspector([cardId], 0);
      },
    }
  );
}

function openDeckBuilderModal() {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.cardPackModalOpen = false;
  app.heroModalOpen = false;
  app.shopModalOpen = false;
  app.cardInspectorOpen = false;
  app.deckModalOpen = true;
  app.cardInspectorReturnToDeck = false;
  if (!Array.isArray(app.deckDraft)) {
    app.deckDraft = [...getActiveDeck(app.meta, app.selectedClassId)];
  }
  app.deckModalStatusMsg = '';
  soundEngine.playSfx('ui_click');
  dom.modalOverlay.classList.remove('hidden');
  renderDeckBuilderOverlay();
}

function renderHeroSheetOverlay() {
  if (!app.heroModalOpen) return;
  const cls = CLASSES[app.selectedClassId] || CLASSES.berserker;
  const variant = getClassVariant(cls.id, app.selectedGender);
  const displayName = app.heroName?.trim() || variant.defaultName;
  const level = app.meta.classLevels?.[cls.id] || 1;
  const unspent = app.meta.unspentPoints?.[cls.id] || 0;
  const stats = computePlayerStats(cls.id, app.meta.statPoints?.[cls.id], app.inventory?.equipment || {});
  const upgradeCost = getUpgradeCost(level);
  const canUpgrade = (app.meta.knowledge || 0) >= upgradeCost;

  const statItems = [
    { key: 'maxHp', label: 'VIDA', icon: 'heart', val: `${stats.maxHp}`, gain: '+4 HP' },
    { key: 'armor', label: 'ARMADURA', icon: 'armor_heavy', val: `${stats.armor}`, gain: '+1 ARM' },
    { key: 'attack', label: 'ATAQUE', icon: 'sword', val: `${stats.attack}`, gain: '+1 ATQ' },
    { key: 'luck', label: 'SUERTE', icon: 'crit', val: `${stats.luck}%`, gain: '+3% SUE' },
    { key: 'adaptation', label: 'EXPLOR.', icon: 'adaptation', val: `${stats.adaptation}`, gain: '+1 Visión' },
  ];

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide hero-sheet-modal">
      <div class="hero-sheet-head">
        <div class="hero-sheet-identity">
          <img class="tavern-hero-portrait" src="${variant.portrait}" alt="${displayName}">
          <div>
            <div class="modal-title" style="margin-bottom:2px;text-align:left;">${displayName.toUpperCase()} · ${variant.classTitle.toUpperCase()} NV.${level}</div>
            <div class="inv-modal-sub">CONOCIMIENTO: ${app.meta.knowledge || 0} · PUNTOS LIBRES: ${unspent}</div>
          </div>
        </div>
        <button id="hero-sheet-close-btn" class="retro-btn primary" type="button">CERRAR [ESC]</button>
      </div>

      ${
        unspent > 0
          ? `<div class="unspent-banner" style="margin:6px 0;">PUNTOS POR ASIGNAR: ${unspent} — ELIGE UNA ESTADÍSTICA (+)</div>`
          : ''
      }

      <div class="hero-sheet-stats">
        ${statItems
          .map(
            (st) => `
              <div class="board-stat hero-sheet-stat-card">
                <div class="muted-text">${st.label}</div>
                <div class="board-stat-val">${iconImgHtml(st.icon)}<span>${st.val}</span></div>
                ${
                  unspent > 0
                    ? `<button class="retro-btn primary stat-alloc-btn" data-hero-alloc="${st.key}" type="button" title="Asignar +1 punto (${st.gain})">+ (${st.gain})</button>`
                    : ''
                }
              </div>
            `
          )
          .join('')}
      </div>

      <div class="hero-sheet-footer">
        <button id="hero-sheet-upgrade-btn" class="retro-btn ${canUpgrade ? 'primary' : ''}" type="button" ${canUpgrade ? '' : 'disabled'}>
          SUBIR NIVEL (${upgradeCost} CONOC.)
        </button>
        <button id="hero-sheet-change-btn" class="retro-btn" type="button">CAMBIAR PERSONAJE</button>
      </div>
    </div>
  `;

  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelector('#hero-sheet-close-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
    renderAll();
  });

  dom.modalOverlay.querySelectorAll('[data-hero-alloc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = allocateStatPoint(app.meta, cls.id, btn.dataset.heroAlloc);
      soundEngine.playSfx(res.allocated ? 'upgrade' : 'blocked');
      if (res.allocated) {
        app.tavernNotice = `Punto asignado. Puntos restantes: ${res.remainingPoints}.`;
      }
      renderAll();
      renderHeroSheetOverlay();
    });
  });

  dom.modalOverlay.querySelector('#hero-sheet-upgrade-btn')?.addEventListener('click', () => {
    const up = upgradeClass(app.meta, cls.id);
    soundEngine.playSfx(up.upgraded ? 'upgrade' : 'blocked');
    if (up.upgraded) {
      app.tavernNotice = `Subiste a Nv.${up.newLevel} (+1 punto). Asígnalo aquí y guarda con Varek.`;
    }
    renderAll();
    renderHeroSheetOverlay();
  });

  dom.modalOverlay.querySelector('#hero-sheet-change-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
    app.screen = 'charselect';
    renderAll();
  });
}

function openHeroSheetModal() {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.deckModalOpen = false;
  app.cardPackModalOpen = false;
  app.shopModalOpen = false;
  app.cardInspectorOpen = false;
  app.audioPanelOpen = false;
  app.heroModalOpen = true;
  hideTooltip();
  soundEngine.playSfx('ui_click');
  renderHeroSheetOverlay();
}

function openCardPackModal({
  title = 'SOBRE DE CARTAS',
  subtitle = 'Gira el sobre en 3D o pulsa ABRIR para revelar tus 3 cartas.',
  rewardLine = '',
  packTier = 'bronze',
  cardIds = [],
  onResolved = null,
} = {}) {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.deckModalOpen = false;
  app.shopModalOpen = false;
  app.cardInspectorOpen = false;
  app.cardPackModalOpen = true;

  const activeClassId = app.run?.classId || app.selectedClassId;
  app.cardPackController = renderCardPackModal(
    dom.modalOverlay,
    {
      title,
      subtitle,
      rewardLine,
      packTier,
      cardIds,
      ownedCounts: getCardCollectionCounts(app.meta),
      deckSize: getActiveDeck(app.meta, activeClassId).length,
    },
    {
      onPlaySfx: (sfxName) => soundEngine.playSfx(sfxName),
      onCollectAll: (pickedIds) => {
        const results = pickedIds.map((cardId) =>
          addCardToCollection(app.meta, cardId, {
            autoAddToClassId: activeClassId,
          })
        );
        soundEngine.playSfx('upgrade');
        closeModal();
        onResolved?.({
          skipped: false,
          cardIds: pickedIds,
          cardId: pickedIds[pickedIds.length - 1] || null,
          addedCount: results.length,
          addedToDeck: results.some((r) => r.addedToDeck),
          results,
        });
      },
    }
  );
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

function handleOpenWorldDefeat(enemyName = '') {
  clearEnemyTurnTimers();
  if (app.run?.player) {
    app.run.player.hp = app.run.player.maxHp;
    app.inventory = extractInventoryFromPlayer(app.run.player);
  }
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  dom.gameScreen?.classList.remove('card-combat-active');
  soundEngine.playSfx('defeat');

  const body = `Caíste en batalla ante <strong>${enemyName || 'las criaturas de Dark Adre'}</strong>. Un vigía te devuelve sano y salvo junto al hogar de <strong>El Último Rescoldo</strong>; conservas tu equipo, oro y mapa explorado.`;
  showModal('RETIRADA DE EMERGENCIA', body, 'DESPERTAR EN LA TABERNA', () => {
    returnToTavern('Despertaste a salvo en El Último Rescoldo con todas tus fuerzas recuperadas.');
  });
}

function openWorldEventModal(eventId) {
  const event = WORLD_EVENTS[eventId];
  if (!event) return;
  const run = app.run;
  const biome = getBiomeAt(run.world.playerPos.x, run.world.playerPos.y, run.world.width, run.world.height);
  app.modalOpen = true;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">${event.title}</div>
      <div class="modal-body">${event.description}</div>
      <div class="event-choices">
        ${event.choices
          .map((c, idx) => {
            const disabled = typeof c.canSelect === 'function' ? !c.canSelect(run, app.meta) : false;
            return `<button class="retro-btn ${idx === 0 ? 'primary' : ''}" data-event-choice="${idx}" type="button" ${disabled ? 'disabled' : ''}>${c.label}</button>`;
          })
          .join('')}
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelectorAll('[data-event-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choiceIdx = Number(btn.dataset.eventChoice);
      const outcome = resolveEventChoiceDetailed(eventId, choiceIdx, run, app.meta, {
        biomeId: biome.id,
      });
      markEventResolved(run.world, run.world.playerPos.x, run.world.playerPos.y);
      run.message = outcome.message;
      run.emote = 'happy';
      closeModal();
      soundEngine.playSfx('chest_loot');
      renderAll();

      if (outcome.openCardPack) {
        const packSpec = outcome.openCardPack;
        openCardPackModal({
          title: packSpec.title || 'SOBRE DE EVENTO',
          subtitle: packSpec.subtitle || 'Elige 1 carta o cámbiala por Oro.',
          rewardLine: packSpec.rewardLine || `Evento en ${biome.name}`,
          cardIds: rollCardPackChoices(packSpec.poolKey || biome.id, 3),
          skipGoldBonus: packSpec.skipGoldBonus ?? 9,
          onResolved: (packRes) => {
            run.message = packRes.skipped
              ? `Evento completado (+${packRes.bonusGold} Oro).`
              : `¡Carta obtenida del evento${packRes.addedToDeck ? ' y añadida al Mazo' : ' (en Colección)'}!`;
            renderAll();
          },
        });
      }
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
        if (mode === 'combat' && app.run.cardDuel?.status === 'active') {
          if (app.enemyTurnBusy || app.run.cardDuel.turnPhase === 'enemy') {
            soundEngine.playSfx('blocked');
            return;
          }
          const itemId = container === 'backpack' ? app.run.player.backpack[idx] : app.run.player.potions[idx];
          if (!itemId) return;
          const item = getItemData(itemId);
          const healAmt = item?.healAmount || 16;
          app.run.player.hp = Math.min(app.run.player.maxHp, app.run.player.hp + healAmt);
          app.run.cardDuel.player.hp = Math.min(app.run.cardDuel.player.maxHp, app.run.cardDuel.player.hp + healAmt);
          if (container === 'backpack') {
            app.run.player.backpack[idx] = null;
          } else {
            app.run.player.potions[idx] = null;
          }
          app.run.emote = 'happy';
          soundEngine.playSfx('potion');
          app.inventorySelection = null;
          syncAfterMutation(`Usaste ${item.name} (+${healAmt} HP).`);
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
  const activeDeck = getActiveDeck(app.meta, app.selectedClassId);
  renderShopModal(
    dom.modalOverlay,
    {
      heroName: app.heroName,
      gold: app.inventory.gold,
      equipment: app.inventory.equipment,
      backpack: app.inventory.backpack,
      potions: app.inventory.potions,
      stock: TAVERN_SHOP_STOCK,
      activeTab: app.shopTab,
      cardPacks: CARD_SHOP_PACKS,
      cardSingles: CARD_SHOP_SINGLES,
      cardCollection: getCardCollectionCounts(app.meta),
      deckSize: activeDeck.length,
      statusMsg: app.shopStatusMsg,
    },
    {
      onSwitchTab: (tab) => {
        soundEngine.playSfx('ui_click');
        app.shopTab = tab === 'gear' ? 'gear' : 'cards';
        app.shopStatusMsg = '';
        renderShopModalOverlay();
      },
      onOpenDeckBuilder: () => {
        app.shopModalOpen = false;
        app.shopStatusMsg = '';
        openDeckBuilderModal();
      },
      onBuyCardPack: (packId) => {
        const pack = CARD_SHOP_PACKS.find((p) => p.id === packId);
        if (!pack) return;
        const res = buyCardPack(app.inventory, pack, pack.price);
        if (!res.bought) {
          soundEngine.playSfx('blocked');
          app.shopStatusMsg = `Oro insuficiente: necesitas ${res.cost} Oro para ${pack.name}.`;
          renderShopModalOverlay();
          return;
        }
        soundEngine.playSfx('chest_loot');
        app.shopModalOpen = false;
        openCardPackModal({
          title: pack.name.toUpperCase(),
          subtitle: 'Gira el sobre en 3D o pulsa ABRIR para revelar tus 3 cartas.',
          rewardLine: `Sobre adquirido por ${pack.price} Oro · Oro restante: ${res.newGold}`,
          packTier: pack.tier || 'bronze',
          cardIds: res.cardIds,
          onResolved: (packRes) => {
            const names = (packRes.cardIds || [])
              .map((id) => getCardData(id)?.name)
              .filter(Boolean)
              .join(', ');
            app.tavernNotice = `¡Obtuviste 3 cartas en ${pack.name}: ${names}!`;
            app.shopStatusMsg = `¡Guardaste 3 cartas: ${names}!`;
            app.shopModalOpen = true;
            app.modalOpen = true;
            dom.modalOverlay.classList.remove('hidden');
            renderAll();
            renderShopModalOverlay();
          },
        });
      },
      onBuyCardSingle: (cardId, price) => {
        const res = buyCardSingle(
          app.inventory,
          app.meta,
          app.selectedClassId,
          cardId,
          price,
          { autoAddToDeck: true }
        );
        if (!res.bought) {
          soundEngine.playSfx('blocked');
          app.shopStatusMsg =
            res.reason === 'insufficient_gold'
              ? `Oro insuficiente: necesitas ${res.cost} Oro.`
              : 'Ya alcanzaste el límite máximo (9 copias) de esa carta.';
          renderShopModalOverlay();
          return;
        }
        soundEngine.playSfx('chest_loot');
        const deckNote = res.addedToDeck ? ' (añadida al Mazo)' : ' (en Colección)';
        app.tavernNotice = `Compraste ${res.cardName}${deckNote} por ${res.price} Oro.`;
        app.shopStatusMsg = `¡Comprada! ${res.cardName}${deckNote} (-${res.price} Oro).`;
        renderAll();
        renderShopModalOverlay();
      },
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

function openShopModal(defaultTab = 'cards') {
  app.modalOpen = true;
  app.shopModalOpen = true;
  app.shopTab = defaultTab === 'gear' ? 'gear' : 'cards';
  app.inventoryModalOpen = false;
  app.deckModalOpen = false;
  app.audioPanelOpen = false;
  app.shopStatusMsg = '';
  hideTooltip();
  soundEngine.playSfx('ui_click');
  renderShopModalOverlay();
}

function openHelpModal() {
  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.deckModalOpen = false;
  app.heroModalOpen = false;
  app.shopModalOpen = false;
  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide help-modal">
      <div class="modal-title">CONTROLES Y GUÍA · EL ÚLTIMO RESCOLDO</div>
      <div class="help-list">
        <div><strong>La Taberna (El Último Rescoldo):</strong> Centro de duelistas de cartas. Enfréntate en la <strong>Mesa de Cartas</strong>, gana <strong>Oro</strong> y <strong>Conocimiento</strong>, y prepara tu mazo para futuros rangos, NPCs y eventos.</div>
        <div><strong>Combate de Cartas (3 ⚡/turno):</strong> Juega cartas con <strong>[1–5]</strong> y termina turno con <strong>[E]</strong> (<strong>[RB]</strong> en mando). Las <strong>Cartas de Campo</strong> transforman el tablero 3 turnos y los <strong>combos (x2–x5)</strong> escalan rayos y audio FM.</div>
        <div><strong>Grimorio y Visor 3D [I]:</strong> Pulsa <strong>[I]</strong> para editar <strong>Mi Mazo (10–16 cartas, máx. 3 copias)</strong> e inspeccionar tus <strong>19 cartas ilustradas en 3D</strong> (<strong>[F]</strong> voltear 180°, <strong>[←/→]</strong> navegar).</div>
        <div><strong>Tienda de Cartas y Héroe:</strong> Compra <strong>Sobres aleatorios</strong> y <strong>Cartas sueltas</strong> en la <strong>Tienda</strong> con tu Oro, y abre <strong>HÉROE</strong> para subir de nivel con Conocimiento y mejorar tus estadísticas.</div>
        <div><strong>Varek (Guardar Partida):</strong> Habla con Varek en la Taberna para guardar tu progreso en cualquiera de las <strong>3 ranuras</strong> del libro.</div>
        <div><strong>Teclado y Mando:</strong> <strong>[WASD / Flechas]</strong> o <strong>[D-Pad / Stick]</strong> navegar 2D, <strong>[Enter / Espacio]</strong> o <strong>[A / ✕]</strong> confirmar, <strong>[I]</strong> o <strong>[Y / △]</strong> Grimorio, <strong>[H]</strong> o <strong>[Select]</strong> Guía, <strong>[M]</strong> Audio, <strong>[C]</strong> CRT y <strong>[Esc]</strong> o <strong>[B / ○]</strong> volver.</div>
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
  const activeEnemy = app.run?.cardDuel?.enemy || app.run?.combat?.enemy;
  const track = resolveTrackForContext({
    screen: app.screen,
    mode: app.run?.mode,
    corruptionTier: 'lucid',
    isBoss: Boolean(activeEnemy?.isBoss),
    bossPhase2: Boolean(
      app.run?.combat?.bossPhase2 || (activeEnemy?.isBoss && activeEnemy.hp <= activeEnemy.maxHp * 0.5)
    ),
  });
  soundEngine.setTrack(track);

  let intensity = 0;
  if (app.run?.mode === 'combat') {
    const lowHp = Boolean(app.run.player && app.run.player.hp <= app.run.player.maxHp * 0.35);
    intensity = activeEnemy?.isBoss || lowHp ? 2 : 1;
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
  clearEnemyTurnTimers();
  if (app.run?.player) {
    app.inventory = extractInventoryFromPlayer(app.run.player);
  }
  app.tavernMode = 'hub';
  app.tavernIntroStep = null;
  app.tavernNotice = notice;
  app.screen = 'tavern';
  app.run = null;
  app.lastRenderedCombatSeq = 0;
  dom.gameScreen?.classList.remove('card-combat-active');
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

  const areaId = 1;
  app.activeAreaId = areaId;
  const savedWorld = app.worlds[areaId];
  const existingWorld =
    savedWorld &&
    savedWorld.width === 64 &&
    savedWorld.height === 64 &&
    savedWorld.worldVersion === WORLD_LAYOUT_VERSION
      ? savedWorld
      : null;

  app.run = createRunState(app.meta, classId, Date.now(), {
    gender,
    heroName,
    areaId,
    existingWorld,
    inventory: app.inventory,
    encounterSeed: Date.now() ^ (app.meta.runs * 2654435761),
  });
  app.worlds[areaId] = app.run.world;
  app.run.message =
    'Exploras el Mundo Abierto de Dark Adre (64×64). Sigue la brújula hacia los 3 Jefes o descubre la tierra libremente.';

  if (options.startWaystone) {
    const visionRadius = getExplorationVisionRadius(app.run.player.adaptation);
    teleportPlayer(app.run.world, options.startWaystone, visionRadius);
    app.run.message = `Viajaste gratis a ${options.startWaystone.label}.`;
  }

  app.screen = 'game';
  app.audioPanelOpen = false;
  closeModal();
  soundEngine.playSfx('ui_click');
  renderAll();
}

function openTavernFastTravelModal() {
  const world = app.worlds[1];
  const stones = world && world.width === 64 ? getUnlockedWaystones(world) : [];
  if (stones.length === 0) return;

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  soundEngine.playSfx('ui_click');

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">VIAJE RÁPIDO — PIEDRAS DE SENDA</div>
      <div class="modal-body">
        Elige cualquier Piedra de Senda desbloqueada para iniciar tu aventura directamente en esa región. El viaje es <strong>gratuito</strong>.
      </div>
      <div class="event-choices">
        ${stones
          .map(
            (st, idx) =>
              `<button class="retro-btn ${idx === 0 ? 'primary' : ''}" data-fast-stone="${idx}" type="button">${st.label.toUpperCase()} (${st.x},${st.y}) · GRATIS</button>`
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

function openGameFastTravelModal() {
  const run = app.run;
  if (!run || run.mode !== 'explore') return;
  const stones = getUnlockedWaystones(run.world);

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;
  soundEngine.playSfx('ui_click');

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">VIAJE RÁPIDO — MUNDO ABIERTO</div>
      <div class="modal-body">
        Viaja sin coste entre las Piedras de Senda descubiertas o regresa a la Taberna central.
      </div>
      <div class="event-choices">
        <button id="game-ft-tavern" class="retro-btn primary" type="button">REGRESAR A LA TABERNA (32,32) · GRATIS</button>
        ${stones
          .map(
            (st, idx) =>
              `<button class="retro-btn" data-game-ft-stone="${idx}" type="button">${st.label.toUpperCase()} (${st.x},${st.y}) · GRATIS</button>`
          )
          .join('')}
        <button id="game-ft-cancel" class="retro-btn" type="button">SEGUIR EXPLORANDO</button>
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelector('#game-ft-tavern')?.addEventListener('click', () => {
    closeModal();
    soundEngine.playSfx('campfire');
    returnToTavern('Viajaste directo a El Último Rescoldo.');
  });

  dom.modalOverlay.querySelectorAll('[data-game-ft-stone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = stones[Number(btn.dataset.gameFtStone)];
      if (!dest) return;
      teleportPlayer(run.world, dest, getExplorationVisionRadius(run.player.adaptation));
      soundEngine.playSfx('upgrade');
      run.emote = 'happy';
      run.message = `Viaje rápido completado hasta ${dest.label} (Gratis).`;
      closeModal();
      renderAll();
    });
  });

  dom.modalOverlay.querySelector('#game-ft-cancel')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function openWaystoneModal(x, y, info) {
  const run = app.run;
  if (!run) return;
  const others = getUnlockedWaystones(run.world).filter((s) => s.key !== info.key);

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.shopModalOpen = false;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">${info.label.toUpperCase()}</div>
      <div class="modal-body">
        ${
          info.newlyUnlocked
            ? '<p style="color:var(--accent-gold);margin-bottom:6px;">★ ¡Piedra de Senda desbloqueada para siempre en tu mapa!</p>'
            : ''
        }
        <p>Las runas cian abren un atajo entre regiones. El viaje rápido hacia la Taberna u otra Piedra activada es <strong>gratuito</strong>.</p>
      </div>
      <div class="event-choices">
        <button id="ws-to-tavern" class="retro-btn primary" type="button">
          VOLVER A LA TABERNA (GRATIS)
        </button>
        ${others
          .map(
            (st, idx) =>
              `<button class="retro-btn" data-ws-dest="${idx}" type="button">IR A ${st.label.toUpperCase()} (${st.x},${st.y}) · GRATIS</button>`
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
    returnToTavern(`Regresaste por la ${info.label} a El Último Rescoldo.`);
  });

  dom.modalOverlay.querySelectorAll('[data-ws-dest]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dest = others[Number(btn.dataset.wsDest)];
      if (!dest) return;
      closeModal();
      teleportPlayer(run.world, dest, getExplorationVisionRadius(run.player.adaptation));
      soundEngine.playSfx('upgrade');
      run.emote = 'happy';
      run.message = `Atajo completado hasta ${dest.label} (Gratis).`;
      renderAll();
    });
  });

  dom.modalOverlay.querySelector('#ws-stay')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
  });
}

function openCampfireBlessingModal(biome, hpHealed) {
  const run = app.run;
  if (!run) return;
  const blessings = Object.values(CAMPFIRE_BLESSINGS);

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.deckModalOpen = false;
  app.shopModalOpen = false;

  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide campfire-modal">
      <div class="modal-title">HOGUERA TÁCTICA · ${(biome?.shortName || 'BIOMA').toUpperCase()}</div>
      <div class="modal-body">
        <p>Descansas junto al fuego y restauras toda tu vida (<strong>+${hpHealed} HP</strong> · ${run.player.hp}/${run.player.maxHp}). Escoge una <strong>bendición táctica</strong> para tu próximo duelo:</p>
      </div>
      <div class="campfire-blessings-grid">
        ${blessings
          .map(
            (b, idx) => `
              <button
                class="retro-btn ${idx === 0 ? 'primary' : ''} campfire-blessing-btn"
                data-campfire-blessing="${b.id}"
                type="button"
              >
                <span class="campfire-blessing-title">${b.name} (${b.shortLabel})</span>
                <span class="campfire-blessing-desc">${b.desc}</span>
              </button>
            `
          )
          .join('')}
      </div>
      <div style="display:flex;justify-content:center;margin-top:8px;">
        <button id="campfire-skip-btn" class="retro-btn" type="button">SEGUIR SIN BENDICIÓN</button>
      </div>
    </div>
  `;
  dom.modalOverlay.classList.remove('hidden');

  dom.modalOverlay.querySelectorAll('[data-campfire-blessing]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const blessingId = btn.dataset.campfireBlessing;
      const spec = getCampfireBlessing(blessingId);
      run.campfireBlessing = blessingId;
      soundEngine.playSfx('upgrade');
      run.emote = 'happy';
      run.message = `Bendición activa: ${spec?.name || blessingId} (${spec?.shortLabel || ''}) para tu próximo duelo.`;
      closeModal();
      renderAll();
    });
  });

  dom.modalOverlay.querySelector('#campfire-skip-btn')?.addEventListener('click', () => {
    soundEngine.playSfx('ui_click');
    closeModal();
    renderAll();
  });
}

function openPurifyShrineModal(x, y, biomeArg = null) {
  const run = app.run;
  if (!run) return;
  const biome = biomeArg || getBiomeAt(x, y, run.world.width, run.world.height);
  const healPackAmt = Math.max(8, Math.round(run.player.maxHp * SHRINE_HEAL_RATIO));
  const healTransmuteAmt = Math.max(8, Math.round(run.player.maxHp * 0.2));

  app.modalOpen = true;
  app.inventoryModalOpen = false;
  app.deckModalOpen = false;
  app.shopModalOpen = false;

  let subMode = 'menu';

  const renderShrineInner = () => {
    const deck = getActiveDeck(app.meta, run.classId);
    const canPurge = deck.length > MIN_DECK_SIZE;

    if (subMode === 'menu') {
      dom.modalOverlay.innerHTML = `
        <div class="modal-card wide shrine-modal">
          <div class="modal-title">SANTUARIO DE TRANSMUTACIÓN · ${biome.shortName.toUpperCase()}</div>
          <div class="modal-body">
            <p>Un obelisco rúnico vibra ante tu mazo actual (<strong>${deck.length} cartas</strong>). Escoge cómo canalizar su poder:</p>
          </div>
          <div class="event-choices">
            <button id="shrine-mode-transmute" class="retro-btn primary" type="button">
              TRANSMUTAR 1 CARTA EN OTRA (+${healTransmuteAmt} HP)
            </button>
            <button id="shrine-mode-purge" class="retro-btn" type="button" ${canPurge ? '' : 'disabled'}>
              DEPURAR 1 CARTA (+${SHRINE_PURGE_GOLD_REWARD} ORO · +${SHRINE_PURGE_KNOWLEDGE_REWARD} CON.)${canPurge ? '' : ` · MÍN ${MIN_DECK_SIZE}`}
            </button>
            <button id="shrine-pack-btn" class="retro-btn" type="button">
              SOBRE RÚNICO DE ${biome.shortName.toUpperCase()} (+${healPackAmt} HP Y 3 CARTAS)
            </button>
            <button id="shrine-skip-btn" class="retro-btn" type="button">SEGUIR ADELANTE</button>
          </div>
        </div>
      `;

      dom.modalOverlay.querySelector('#shrine-mode-transmute')?.addEventListener('click', () => {
        soundEngine.playSfx('ui_click');
        subMode = 'transmute';
        renderShrineInner();
      });

      dom.modalOverlay.querySelector('#shrine-mode-purge')?.addEventListener('click', () => {
        soundEngine.playSfx('ui_click');
        subMode = 'purge';
        renderShrineInner();
      });

      dom.modalOverlay.querySelector('#shrine-pack-btn')?.addEventListener('click', () => {
        const actualHeal = Math.min(run.player.maxHp - run.player.hp, healPackAmt);
        run.player.hp = Math.min(run.player.maxHp, run.player.hp + healPackAmt);
        markShrineUsed(run.world, x, y);
        soundEngine.playSfx('campfire');
        run.emote = 'happy';
        closeModal();
        openCardPackModal({
          title: `SOBRE RÚNICO · ${biome.shortName.toUpperCase()}`,
          subtitle: 'Elige 1 carta del santuario o cámbiala por Oro.',
          rewardLine: `+${actualHeal} HP restaurado en el santuario`,
          cardIds: rollCardPackChoices(biome.id, 3),
          skipGoldBonus: 10,
          onResolved: (packRes) => {
            run.message = packRes.skipped
              ? `Santuario rúnico: +${actualHeal} HP y +${packRes.bonusGold} Oro.`
              : `Santuario rúnico: +${actualHeal} HP y nueva carta añadida.`;
            renderAll();
          },
        });
      });

      dom.modalOverlay.querySelector('#shrine-skip-btn')?.addEventListener('click', () => {
        soundEngine.playSfx('ui_click');
        closeModal();
      });
      return;
    }

    const counts = {};
    for (const cid of deck) {
      counts[cid] = (counts[cid] || 0) + 1;
    }
    const uniqueIds = Object.keys(counts);
    const isTransmute = subMode === 'transmute';

    dom.modalOverlay.innerHTML = `
      <div class="modal-card wide shrine-modal">
        <div class="inv-modal-header">
          <div>
            <div class="modal-title" style="margin-bottom:2px;text-align:left;">
              ${isTransmute ? 'ELIGE CARTA A TRANSMUTAR' : 'ELIGE CARTA A DEPURAR'}
            </div>
            <div class="inv-modal-sub">
              ${
                isTransmute
                  ? `Reemplaza 1 copia por una carta aleatoria distinta (+${healTransmuteAmt} HP)`
                  : `Retira 1 copia permanente del mazo (+${SHRINE_PURGE_GOLD_REWARD} Oro · +${SHRINE_PURGE_KNOWLEDGE_REWARD} Con.)`
              }
            </div>
          </div>
          <button id="shrine-back-btn" class="retro-btn" type="button">VOLVER</button>
        </div>
        <div class="shrine-card-grid">
          ${uniqueIds
            .map((cid) => {
              const card = getCardData(cid);
              if (!card) return '';
              return `
                <button class="retro-btn shrine-card-btn" data-shrine-card="${cid}" type="button">
                  <img class="shop-card-thumb" src="${card.art}" alt="${card.name}">
                  <span class="shrine-card-info">
                    <strong>${card.name}</strong>
                    <span>${card.cost}⚡ · x${counts[cid]} en mazo</span>
                  </span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;

    dom.modalOverlay.querySelector('#shrine-back-btn')?.addEventListener('click', () => {
      soundEngine.playSfx('ui_click');
      subMode = 'menu';
      renderShrineInner();
    });

    dom.modalOverlay.querySelectorAll('[data-shrine-card]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.shrineCard;
        const res = transmuteCardInDeck(app.meta, run.classId, cid, { mode: subMode });
        if (!res.ok) {
          soundEngine.playSfx('blocked');
          return;
        }
        markShrineUsed(run.world, x, y);
        soundEngine.playSfx('upgrade');
        run.emote = 'happy';
        const oldName = getCardData(res.removedCardId)?.name || res.removedCardId;
        if (res.mode === 'transmute') {
          const actualHeal = Math.min(run.player.maxHp - run.player.hp, healTransmuteAmt);
          run.player.hp = Math.min(run.player.maxHp, run.player.hp + healTransmuteAmt);
          const newName = getCardData(res.addedCardId)?.name || res.addedCardId;
          run.message = `Transmutación: ${oldName} → ${newName} (+${actualHeal} HP).`;
        } else {
          run.player.gold += res.goldReward;
          app.meta.knowledge += res.knowledgeReward;
          run.message = `Carta depurada: -1 ${oldName} (+${res.goldReward} Oro, +${res.knowledgeReward} Con.).`;
        }
        closeModal();
        renderAll();
      });
    });
  };

  dom.modalOverlay.classList.remove('hidden');
  renderShrineInner();
}

function handleStepTo(tx, ty) {
  const run = app.run;
  if (!run || run.mode !== 'explore' || app.modalOpen) return;

  const prevPos = { ...run.world.playerPos };
  const visionRadius = getExplorationVisionRadius(run.player.adaptation);
  const res = movePlayer(run.world, tx, ty, visionRadius);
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
      'Entraste a El Último Rescoldo: tus heridas sanaron y tu equipo está listo para explorar.'
    );
    return;
  }

  soundEngine.playSfx('step');
  const biome = getBiomeAt(tx, ty, run.world.width, run.world.height);

  let pendingWatchtowerPack = null;
  let pendingChestPack = null;

  if (res.campfireAvailable) {
    const hpHealed = Math.max(0, run.player.maxHp - run.player.hp);
    run.player.hp = run.player.maxHp;
    markCampfireUsed(run.world, tx, ty);
    soundEngine.playSfx('campfire');
    run.emote = 'happy';
    run.message = `Hoguera en ${biome.name}: vida restaurada (+${hpHealed} HP). Elige una bendición táctica.`;
    renderAll();
    openCampfireBlessingModal(biome, hpHealed);
    return;
  } else if (res.tile === 'campfire') {
    run.emote = 'normal';
    run.message = 'Cenizas frías: esta hoguera ya fue usada en esta salida.';
  } else if (res.watchtowerReached) {
    const tower = activateWatchtower(run.world, tx, ty);
    soundEngine.playSfx('upgrade');
    run.emote = 'happy';
    run.message = tower.newlyUnlocked
      ? `¡Atalaya de ${tower.biomeName} activada! Región revelada por completo (${tower.unlockedRegionCount}/${tower.totalRegions} · ${tower.regionUnopenedChests} cofre(s)).`
      : `Atalaya de ${tower.biomeName}: región ya desbloqueada (${tower.exploredPct}% explorado).`;
    if (tower.newlyUnlocked) {
      pendingWatchtowerPack = tower;
    }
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
    run.message = `Santuario de Transmutación en ${biome.name}.`;
    renderAll();
    openPurifyShrineModal(tx, ty, biome);
    return;
  } else if (res.shrineUsed) {
    run.emote = 'normal';
    run.message = 'Obelisco en silencio: ya recibiste su bendición.';
  } else if (res.chestLoot) {
    soundEngine.playSfx('chest_loot');
    run.player.gold += res.chestLoot.gold;
    run.emote = 'happy';
    run.message = `¡Cofre abierto en ${biome.name}! +${res.chestLoot.gold} Oro · Elige 1 carta.`;
    pendingChestPack = { gold: res.chestLoot.gold, biome };
  } else {
    run.emote = 'normal';
    run.message = `Exploras ${biome.name} (${biome.recommendedLevel}). Sigue la brújula o busca cofres y atalayas.`;
  }

  if (res.encounterEnemyId) {
    const enemySpec = ENEMIES[res.encounterEnemyId];
    if (enemySpec) {
      run.prevExplorePos = prevPos;
      run.mode = 'combat';
      run.emote = 'alert';
      run.combat = null;
      app.lastRenderedCardSeq = -1;
      app.kbdFocus = { scope: null, index: -1, anchor: null };
      run.cardDuel = createCardDuel({
        classId: run.classId,
        heroName: run.player.heroName,
        gender: run.gender,
        stats: run.player,
        playerDeck: getActiveDeck(app.meta, run.classId),
        campfireBlessing: run.campfireBlessing,
        worldEnemy: {
          ...enemySpec,
          id: res.encounterEnemyId,
          biomeId: biome.id,
          biomeName: biome.name,
          startFieldId: biome.fieldId,
        },
        currentPlayerHp: run.player.hp,
      });
      run.campfireBlessing = null;
      soundEngine.playSfx('card_draw');
      renderAll();
      return;
    }
  }

  if (res.eventId) {
    renderAll();
    openWorldEventModal(res.eventId);
    return;
  }

  renderAll();

  if (pendingChestPack) {
    openCardPackModal({
      title: `COFRE DE CARTAS · ${pendingChestPack.biome.shortName}`,
      subtitle: 'Escoge 1 carta del cofre o cambia el sobre por Oro.',
      rewardLine: `+${pendingChestPack.gold} Oro recogido`,
      cardIds: rollCardPackChoices(pendingChestPack.biome.id, 3),
      skipGoldBonus: 8,
      onResolved: (packRes) => {
        run.message = packRes.skipped
          ? `Cofre saqueado: +${pendingChestPack.gold + packRes.bonusGold} Oro total.`
          : `¡Carta obtenida del cofre${packRes.addedToDeck ? ' y añadida al Mazo' : ' (en Colección)'}!`;
        renderAll();
      },
    });
    return;
  }

  if (pendingWatchtowerPack) {
    openCardPackModal({
      title: `BOTÍN DE ATALAYA · ${pendingWatchtowerPack.biomeName.toUpperCase()}`,
      subtitle: 'Recompensa por descubrir toda la región: elige 1 carta táctica o de campo.',
      rewardLine: `Región revelada al 100% (${pendingWatchtowerPack.unlockedRegionCount}/${pendingWatchtowerPack.totalRegions})`,
      cardIds: rollCardPackChoices('watchtower', 3),
      skipGoldBonus: 10,
      onResolved: (packRes) => {
        run.message = packRes.skipped
          ? `¡Atalaya activada! +${packRes.bonusGold} Oro extra.`
          : `¡Atalaya activada y carta añadida${packRes.addedToDeck ? ' al Mazo' : ' a la Colección'}!`;
        renderAll();
      },
    });
  }
}

function handleWorldCardVictory(duel) {
  const run = app.run;
  if (!run || run.cardDuel !== duel) return;
  clearEnemyTurnTimers();

  run.player.hp = Math.max(1, Math.min(run.player.maxHp, duel.player.hp));
  clearTileEnemy(run.world, run.world.playerPos.x, run.world.playerPos.y);

  const biome = getBiomeAt(run.world.playerPos.x, run.world.playerPos.y, run.world.width, run.world.height);
  const rewards = computeWorldCardRewards(duel.enemy.id, biome.id, run.player);

  run.player.gold += rewards.gold;
  app.meta.knowledge += rewards.knowledge;
  if (rewards.amuletHeal > 0) {
    run.player.hp = Math.min(run.player.maxHp, run.player.hp + rewards.amuletHeal);
  }
  if (rewards.amuletPenalty > 0) {
    run.player.hp = Math.max(1, run.player.hp - rewards.amuletPenalty);
  }

  if (rewards.isBoss) {
    app.meta.victories += 1;
    recordBossDefeated(app.meta, duel.enemy.id);
  }

  const bossesNow = app.meta.defeatedBosses?.length || 0;
  const allBossesDone = bossesNow >= 3;
  run.emote = 'happy';

  const title = allBossesDone && rewards.isBoss
    ? '¡LOS 3 SEÑORES HAN CAÍDO · ELIGE RECOMPENSA!'
    : rewards.isBoss
      ? `¡JEFE DERROTADO (${bossesNow}/3)! ELIGE CARTA`
      : '¡VICTORIA! ELIGE 1 CARTA';

  const rewardLine = `+${rewards.gold} Oro · +${rewards.knowledge} Conocimiento`;

  const finishVictoryFlow = (packRes) => {
    const packNote = packRes?.skipped
      ? `+${packRes.bonusGold} Oro extra`
      : `Carta añadida${packRes?.addedToDeck ? ' al Mazo' : ' a tu Colección'}`;

    if (rewards.isBoss) {
      app.modalOpen = true;
      app.inventoryModalOpen = false;
      app.deckModalOpen = false;
      app.cardPackModalOpen = false;
      app.shopModalOpen = false;
      dom.modalOverlay.innerHTML = `
        <div class="modal-card wide">
          <div class="modal-title">${allBossesDone ? '¡LOS 3 SEÑORES DE DARK ADRE HAN CAÍDO!' : `¡JEFE DERROTADO (${bossesNow}/3)!`}</div>
          <div class="modal-body">
            <p>${rewardLine} · ${packNote}</p>
            ${allBossesDone ? '<p style="color:var(--accent-gold);margin-top:6px;">★ Has conquistado las tres guaridas del mundo abierto. Puedes seguir explorando o regresar con Varek para guardar tu leyenda.</p>' : ''}
          </div>
          <div class="event-choices">
            <button id="boss-continue-btn" class="retro-btn primary" type="button">SEGUIR EXPLORANDO</button>
            <button id="boss-tavern-btn" class="retro-btn" type="button">VOLVER A LA TABERNA</button>
          </div>
        </div>
      `;
      dom.modalOverlay.classList.remove('hidden');
      document.getElementById('boss-continue-btn')?.addEventListener('click', () => {
        soundEngine.playSfx('ui_click');
        closeModal();
        run.cardDuel = null;
        run.mode = 'explore';
        run.message = '¡Jefe derrotado! Sigue explorando el mundo abierto de Dark Adre.';
        renderAll();
      });
      document.getElementById('boss-tavern-btn')?.addEventListener('click', () => {
        soundEngine.playSfx('campfire');
        closeModal();
        returnToTavern('¡Victoria ante el Jefe! Habla con Varek para guardar tu progreso.');
      });
      return;
    }

    run.cardDuel = null;
    run.mode = 'explore';
    run.message = `Victoria ante ${duel.enemy.name} (${packNote}). HP: ${run.player.hp}/${run.player.maxHp}.`;
    renderAll();
  };

  openCardPackModal({
    title,
    subtitle: 'Elige 1 carta del botín para reforzar tu estrategia o toma Oro.',
    rewardLine,
    cardIds: rewards.cardPack || rollCardPackChoices(rewards.isBoss ? 'boss' : biome.id, 3),
    skipGoldBonus: rewards.isBoss ? 18 : 8,
    onResolved: finishVictoryFlow,
  });
}

function handleRetreatWorldCardDuel() {
  const run = app.run;
  if (!run || !run.cardDuel) return;
  clearEnemyTurnTimers();
  if (run.cardDuel.status === 'victory') {
    handleWorldCardVictory(run.cardDuel);
    return;
  }
  if (run.cardDuel.status === 'defeat') {
    handleOpenWorldDefeat(run.cardDuel.enemy?.name);
    return;
  }
  run.player.hp = Math.max(1, Math.min(run.player.maxHp, run.cardDuel.player.hp));
  const fallbackPos = run.prevExplorePos;
  if (
    fallbackPos &&
    isWalkable(run.world, fallbackPos.x, fallbackPos.y) &&
    !run.world.enemies[`${fallbackPos.x},${fallbackPos.y}`]
  ) {
    run.world.playerPos = { ...fallbackPos };
  }
  run.cardDuel = null;
  run.mode = 'explore';
  run.emote = 'normal';
  run.message = 'Retrocedes estratégicamente del combate.';
  soundEngine.playSfx('ui_click');
  renderAll();
}

function runAnimatedEnemyCardTurn(duel, isStillActiveFn, { onVictory, onDefeat } = {}) {
  const startRes = beginEnemyTurn(duel);
  if (!startRes.active) {
    playDuelSfxList(duel);
    if (duel.status === 'victory') onVictory?.(duel);
    else if (duel.status === 'defeat') onDefeat?.(duel);
    renderAll();
    return;
  }

  app.enemyTurnBusy = true;
  playDuelSfxList(duel);
  renderAll();

  const runNextEnemyCard = () => {
    if (!isStillActiveFn()) {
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
        app.enemyTurnBusy = false;
        renderAll();
        onVictory?.(duel);
        return;
      }
      if (duel.status === 'defeat') {
        app.enemyTurnBusy = false;
        renderAll();
        onDefeat?.(duel);
        return;
      }
      renderAll();
      scheduleEnemyTimer(runNextEnemyCard, 820);
      return;
    }

    scheduleEnemyTimer(() => {
      if (!isStillActiveFn()) {
        clearEnemyTurnTimers();
        return;
      }
      finishEnemyTurn(duel);
      app.enemyTurnBusy = false;
      playDuelSfxList(duel);
      renderAll();
      if (duel.status === 'defeat') {
        onDefeat?.(duel);
      }
    }, 420);
  };

  scheduleEnemyTimer(runNextEnemyCard, 620);
}

function handlePlayWorldCard(handIndex) {
  const run = app.run;
  const duel = run?.cardDuel;
  if (!duel || duel.status !== 'active' || app.enemyTurnBusy || duel.turnPhase === 'enemy') return;
  const res = playCard(duel, handIndex);
  if (!res.played) {
    soundEngine.playSfx('blocked');
    return;
  }
  playDuelSfxList(duel);
  renderAll();
  if (duel.status === 'victory') {
    handleWorldCardVictory(duel);
  } else if (duel.status === 'defeat') {
    handleOpenWorldDefeat(duel.enemy?.name);
  }
}

function handleEndWorldCardTurn() {
  const run = app.run;
  const duel = run?.cardDuel;
  if (!duel || duel.status !== 'active' || app.enemyTurnBusy || duel.turnPhase === 'enemy') return;

  runAnimatedEnemyCardTurn(
    duel,
    () => Boolean(app.run?.cardDuel === duel && app.run?.mode === 'combat' && app.screen === 'game'),
    {
      onVictory: (d) => handleWorldCardVictory(d),
      onDefeat: (d) => handleOpenWorldDefeat(d.enemy?.name),
    }
  );
}

function playDuelSfxList(duel) {
  for (let i = 0; i < (duel?.lastSfx || []).length; i += 1) {
    const sfx = duel.lastSfx[i];
    if (i === 0) soundEngine.playSfx(sfx);
    else setTimeout(() => soundEngine.playSfx(sfx), i * 110);
  }
}

function awardCardDuelVictory(duel) {
  app.inventory.gold = (app.inventory.gold || 0) + (duel.rewardGold || 0);
  app.meta.knowledge = (app.meta.knowledge || 0) + (duel.rewardKnowledge || 0);
  app.meta.victories = (app.meta.victories || 0) + 1;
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
  if ((app.inventory.gold || 0) < (opp.betGold || 0)) {
    soundEngine.playSfx('blocked');
    app.tavernNotice = `Necesitas ${opp.betGold} Oro para apostar en ${opp.title}.`;
    renderAll();
    return;
  }
  if (opp.betGold > 0) {
    app.inventory.gold -= opp.betGold;
  }
  const stats = computePlayerStats(
    app.selectedClassId,
    app.meta.statPoints?.[app.selectedClassId],
    app.inventory.equipment
  );
  const variant = getClassVariant(app.selectedClassId, app.selectedGender);
  const displayName = (app.heroName || '').trim() || variant.defaultName;
  app.cardOpponentId = opp.id;
  app.kbdFocus = { scope: null, index: -1, anchor: null };
  app.cardDuel = createCardDuel({
    classId: app.selectedClassId,
    heroName: displayName,
    gender: app.selectedGender,
    stats,
    opponentId: opp.id,
    playerDeck: getActiveDeck(app.meta, app.selectedClassId),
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

  runAnimatedEnemyCardTurn(
    duel,
    () => Boolean(app.cardDuel === duel && app.tavernMode === 'card_duel' && app.screen === 'tavern'),
    {
      onVictory: (d) => awardCardDuelVictory(d),
    }
  );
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
          gold: app.inventory.gold,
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
          onOpenDeckBuilder: () => openDeckBuilderModal(),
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
      if (!app.modalOpen) {
        const sameMode = app.kbdFocus.scope === 'tavern' && app.kbdFocus.tavernMode === 'card_duel';
        syncCardDuelScopeFocus('tavern', app.cardDuel, {
          preserveFocus: sameMode,
          isFreshDeal: isFreshCardAction && app.cardDuel.lastActionType === 'deal',
        });
        app.kbdFocus.tavernMode = 'card_duel';
      }
      return;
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
          activeAreaId: 1,
          unlockedWaystones:
            app.worlds[1] &&
            app.worlds[1].width === 64 &&
            app.worlds[1].worldVersion === WORLD_LAYOUT_VERSION
              ? getUnlockedWaystones(app.worlds[1])
              : [],
        },
        app.audio,
        {
          onOpenInventory: () => openDeckBuilderModal(),
          onOpenShop: () => openShopModal(),
          onOpenCardLobby: () => openCardLobby(),
          onOpenHeroSheet: () => openHeroSheetModal(),
          onOpenFastTravel: () => openTavernFastTravelModal(),
          onSelectArea: () => {},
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
  const biome = getBiomeAt(run.world.playerPos.x, run.world.playerPos.y, run.world.width, run.world.height);
  const isCardCombat = run.mode === 'combat' && Boolean(run.cardDuel);
  dom.gameScreen.classList.toggle('card-combat-active', isCardCombat);

  if (dom.zoneAreaLabel) {
    dom.zoneAreaLabel.textContent = biome.shortName;
  }
  dom.zoneCoords.textContent = `${run.world.playerPos.x},${run.world.playerPos.y}`;
  dom.stageBanner.textContent = run.message;

  renderMinimap(dom.minimapCanvas, run.world);
  renderStatsPanel(dom.statsPanel, run.player, biome);
  if (dom.inventoryPanel) {
    renderInventoryPanel(dom.inventoryPanel, run.player, {
      onOpenInventory: (sel = null) => openInventoryModal(sel),
      onClickPotion: (idx) => {
        if (run.mode === 'explore') {
          const res = usePotionOutsideCombat(run, idx);
          if (res.used) soundEngine.playSfx('potion');
          renderAll();
        }
      },
      onShowTooltip: showTooltip,
      onMoveTooltip: moveTooltip,
      onHideTooltip: hideTooltip,
    });
  }

  renderExplorationCompassPanel(dom.timelinePanel, run.world, run.player, app.meta, {
    campfireBlessing: run.campfireBlessing,
    onOpenDeckBuilder: () => openDeckBuilderModal(),
    onOpenInventory: () => openDeckBuilderModal(),
    onOpenFastTravel: () => openGameFastTravelModal(),
    onReturnTavern: () => returnToTavern(),
  });
  renderPortraitDock(
    dom.portraitImg,
    dom.portraitEmote,
    dom.portraitDock,
    run.classId,
    run.gender,
    run.emote
  );

  if (run.mode === 'combat' && run.cardDuel) {
    dom.exploreViewport.classList.remove('active');
    dom.combatViewport.classList.add('active');
    const variant = getClassVariant(run.classId, run.gender);
    const isFreshCardAction = run.cardDuel.seq !== app.lastRenderedCardSeq;
    app.lastRenderedCardSeq = run.cardDuel.seq;
    renderCardDuelView(
      dom.combatViewport,
      run.cardDuel,
      {
        heroPortrait: variant.portrait,
        heroClassTitle: variant.classTitle,
      },
      {
        onPlayCard: (idx) => handlePlayWorldCard(idx),
        onEndTurn: () => handleEndWorldCardTurn(),
        onForfeitDuel: () => handleRetreatWorldCardDuel(),
        onExitToLobby: () => {
          if (run.cardDuel?.status === 'victory') handleWorldCardVictory(run.cardDuel);
          else handleOpenWorldDefeat(run.cardDuel?.enemy?.name);
        },
      },
      isFreshCardAction
    );
    if (!app.modalOpen) {
      syncCardDuelScopeFocus('combat', run.cardDuel, {
        preserveFocus: app.kbdFocus.scope === 'combat',
        isFreshDeal: isFreshCardAction && run.cardDuel.lastActionType === 'deal',
      });
    }
  } else {
    dom.combatViewport.classList.remove('active');
    dom.exploreViewport.classList.add('active');
    renderWorldCanvas(dom.worldCanvas, run.world, 'lucid', app.hoverTile, app.tick, {});
  }
}

// Eventos de mapa y controles
dom.worldCanvas.addEventListener('mousemove', (e) => {
  if (!app.run || app.run.mode !== 'explore') return;
  app.hoverTile = screenToTile(dom.worldCanvas, e.clientX, e.clientY, app.run.world);
  renderWorldCanvas(dom.worldCanvas, app.run.world, 'lucid', app.hoverTile, app.tick, {});
});

dom.worldCanvas.addEventListener('mouseleave', () => {
  app.hoverTile = null;
  if (app.run && app.run.mode === 'explore') {
    renderWorldCanvas(dom.worldCanvas, app.run.world, 'lucid', null, app.tick, {});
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
    return Array.from(
      root.querySelectorAll('button.combat-btn:not(:disabled), button.card-item:not(:disabled), button.retro-btn:not(:disabled)')
    );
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
    if (app.run?.cardDuel) {
      if (app.run.cardDuel.status !== 'active') {
        const exitIdx = els.findIndex((el) => el.id === 'card-exit-btn');
        if (exitIdx !== -1) return exitIdx;
      }
      const cardIdx = els.findIndex((el) => el.dataset?.cardIndex !== undefined);
      if (cardIdx !== -1) return cardIdx;
      const endTurnIdx = els.findIndex((el) => el.id === 'card-end-turn-btn');
      if (endTurnIdx !== -1) return endTurnIdx;
    }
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

function clearScopeFocus(scope) {
  const root = getScopeRoot(scope);
  root?.querySelectorAll('.kbd-active').forEach((el) => el.classList.remove('kbd-active'));
  app.kbdFocus = { ...app.kbdFocus, scope, index: -1, anchor: null };
}

function syncCardDuelScopeFocus(scope, duel, { preserveFocus = true, isFreshDeal = false } = {}) {
  if (!duel) {
    clearScopeFocus(scope);
    return;
  }
  const els = getFocusableElements(scope);
  const items = els.map((el) => ({
    anchor: getElementFocusAnchor(el),
    isCard: el.dataset?.cardIndex !== undefined,
    cardIndex: el.dataset?.cardIndex !== undefined ? Number(el.dataset.cardIndex) : undefined,
    isEndTurn: el.id === 'card-end-turn-btn',
    isForfeit: el.id === 'card-forfeit-btn',
    isRematch: el.id === 'card-rematch-btn',
    isExit: el.id === 'card-exit-btn',
  }));
  const targetIdx = resolveCardDuelFocusIndex(items, {
    duelStatus: duel.status,
    turnPhase: duel.turnPhase,
    isFreshDeal,
    prevAnchor: app.kbdFocus.scope === scope ? app.kbdFocus.anchor : null,
    preserveFocus,
  });
  if (targetIdx === -1) {
    clearScopeFocus(scope);
  } else {
    applyKbdFocus(scope, targetIdx, { scroll: false });
  }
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
    if (app.deckModalOpen) {
      tryCloseDeckBuilder();
      return true;
    }
    if (app.heroModalOpen) {
      soundEngine.playSfx('ui_click');
      closeModal();
      renderAll();
      return true;
    }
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
      openDeckBuilderModal();
      return true;
    }
    if (!app.modalOpen) {
      const canOpenInTavern =
        app.screen === 'tavern' &&
        (app.tavernMode === 'hub' || app.tavernMode === 'innkeeper_menu' || app.tavernMode === 'card_lobby');
      const canOpenInGame =
        app.screen === 'game' &&
        app.run &&
        app.run.mode === 'explore';
      if (canOpenInTavern || canOpenInGame) {
        openDeckBuilderModal();
        return true;
      }
    }
    return false;
  }

  if (action === 'cancel') {
    if (app.deckModalOpen) {
      tryCloseDeckBuilder();
      return true;
    }
    if (app.heroModalOpen) {
      soundEngine.playSfx('ui_click');
      closeModal();
      renderAll();
      return true;
    }
    if (app.cardPackModalOpen) {
      return true;
    }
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
    if (app.screen === 'game' && app.run?.mode === 'combat' && app.run?.cardDuel && !app.modalOpen) {
      handleRetreatWorldCardDuel();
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
    if (app.cardPackModalOpen && app.cardPackController) {
      const packPhase = app.cardPackController.getPhase?.();
      if (packPhase === 'sealed') {
        if (action === 'up') { app.cardPackController.tiltBy(18, 0); return true; }
        if (action === 'down') { app.cardPackController.tiltBy(-18, 0); return true; }
        if (action === 'left') { app.cardPackController.tiltBy(0, -28); return true; }
        if (action === 'right') { app.cardPackController.tiltBy(0, 28); return true; }
      }
      if (action === 'confirm' || action === 'quickAction') {
        app.cardPackController.triggerPrimary();
        return true;
      }
      return true;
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
    if (app.tavernMode === 'card_duel' && app.cardDuel) {
      if (app.enemyTurnBusy || app.cardDuel.turnPhase === 'enemy') {
        return true;
      }
      if (app.cardDuel.status === 'active' && (action === 'quickAction' || action === 'shoulderRight')) {
        handleEndCardTurn();
        return true;
      }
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
    if (app.run.cardDuel) {
      if (app.enemyTurnBusy || app.run.cardDuel.turnPhase === 'enemy') {
        return true;
      }
      if (app.run.cardDuel.status === 'active' && (action === 'quickAction' || action === 'shoulderRight')) {
        handleEndWorldCardTurn();
        return true;
      }
      return moveOrConfirmScope('combat', action);
    }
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
    const preserve =
      modalObserverWasOpen &&
      (app.inventoryModalOpen ||
        app.deckModalOpen ||
        app.shopModalOpen ||
        app.heroModalOpen ||
        app.cardInspectorOpen);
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
      if (app.screen === 'game' && app.run?.mode === 'combat' && app.run?.cardDuel && !app.modalOpen) {
      handleRetreatWorldCardDuel();
      return true;
    }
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

  if (app.modalOpen && app.cardPackModalOpen && app.cardPackController) {
    const packPhase = app.cardPackController.getPhase?.();
    if (packPhase === 'sealed') {
      if (key === 'w' || key === 'arrowup') {
        e.preventDefault();
        app.cardPackController.tiltBy(18, 0);
        return;
      }
      if (key === 's' || key === 'arrowdown') {
        e.preventDefault();
        app.cardPackController.tiltBy(-18, 0);
        return;
      }
      if (key === 'a' || key === 'arrowleft') {
        e.preventDefault();
        app.cardPackController.tiltBy(0, -28);
        return;
      }
      if (key === 'd' || key === 'arrowright') {
        e.preventDefault();
        app.cardPackController.tiltBy(0, 28);
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        app.cardPackController.resetTilt();
        soundEngine.playSfx('ui_click');
        return;
      }
    }
    if (packPhase === 'reveal' && (key === '1' || key === '2' || key === '3')) {
      e.preventDefault();
      app.cardPackController.revealIndex(Number(key) - 1);
      return;
    }
    if (isModalConfirmKey(key)) {
      e.preventDefault();
      app.cardPackController.triggerPrimary();
      return;
    }
    return;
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
  } else if (app.run.mode === 'combat' && app.run.cardDuel) {
    if (app.enemyTurnBusy || app.run.cardDuel.turnPhase === 'enemy' || app.run.cardDuel.status !== 'active') {
      return;
    }
    if (key >= '1' && key <= '5') {
      const idx = Number(key) - 1;
      if (idx < app.run.cardDuel.hand.length) {
        e.preventDefault();
        handlePlayWorldCard(idx);
      }
      return;
    }
    if (key === 'e' || key === 'tab') {
      e.preventDefault();
      handleEndWorldCardTurn();
    }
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
    renderWorldCanvas(dom.worldCanvas, app.run.world, 'lucid', app.hoverTile, app.tick, {});
  }
}, 550);

renderAll();
