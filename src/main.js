import {
  createAudioState,
  resolveTrackForContext,
  setMusicVolume,
  setSfxVolume,
  toggleMute,
} from './audio/audioState.js';
import { createSoundEngine } from './audio/soundEngine.js';
import { getClassVariant, getDefaultHeroName } from './data/classes.js';
import { ITEMS } from './data/items.js';
import { getInnkeeperIntroLines } from './data/tavernLore.js';
import { createCombat, performPlayerAction, useCombatPotion } from './engine/combat.js';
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
import { renderCharacterSelect } from './ui/characterSelectView.js';
import { renderCombatView } from './ui/combatView.js';
import {
  renderInventoryPanel,
  renderPortraitDock,
  renderStatsPanel,
  renderTimelinePanel,
} from './ui/hudView.js';
import { renderMinimap, renderWorldCanvas, screenToTile } from './ui/mapRenderer.js';
import { renderConfirmSlotActionModal, renderSaveSlotsModal } from './ui/saveModalView.js';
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
  tavernMode: 'hub', // 'intro' | 'innkeeper_menu' | 'hub'
  tavernIntroStep: 0,
  tavernNotice: '',
  meta: createMetaState(),
  slots: initialSlots,
  activeSlotIndex: null,
  audio: loadAudio(),
  titleIndex: hasAnySavedSlot(initialSlots) ? 0 : 1,
  audioPanelOpen: false,
  modalOpen: false,
  run: null,
  combatSpeed: 1,
  crtEnabled: true,
  hoverTile: null,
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
  btnMute: document.getElementById('btn-mute'),
  btnAudio: document.getElementById('btn-audio'),
  audioPopover: document.getElementById('audio-popover'),
  popoverCloseBtn: document.getElementById('popover-close-btn'),
  popoverMuteBtn: document.getElementById('popover-mute-btn'),
  sliderMusic: document.getElementById('slider-music'),
  sliderSfx: document.getElementById('slider-sfx'),
  valMusic: document.getElementById('val-music'),
  valSfx: document.getElementById('val-sfx'),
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

function closeModal() {
  app.modalOpen = false;
  dom.modalOverlay.classList.add('hidden');
}

function showModal(title, bodyHtml, buttonLabel, onConfirm) {
  app.modalOpen = true;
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

function commitSaveToSlot(slotIndex) {
  app.slots = saveToSlot(app.slots, slotIndex, {
    heroName: app.heroName,
    classId: app.selectedClassId,
    gender: app.selectedGender,
    meta: app.meta,
  });
  persistSlots(app.slots);
  app.activeSlotIndex = slotIndex;
  app.tavernMode = 'hub';
  app.tavernNotice = `✓ Partida guardada en Ranura ${slotIndex + 1}.`;
  closeModal();
  soundEngine.playSfx('upgrade');
  renderAll();
}

function openSlotsModal(mode) {
  app.modalOpen = true;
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

        // mode === 'save'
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

function openHelpModal() {
  app.modalOpen = true;
  dom.modalOverlay.innerHTML = `
    <div class="modal-card wide">
      <div class="modal-title">CONTROLES Y GUÍA</div>
      <div class="help-list">
        <div><strong>Guardado (3 slots):</strong> En la Taberna, habla con <strong>Varek, el Tabernero</strong> para guardar tu progreso en una de las 3 ranuras y cargarla luego desde el Menú Principal.</div>
        <div><strong>Exploración:</strong> Usa <strong>WASD / Flechas</strong> o haz clic en casillas adyacentes para avanzar hacia las Ruinas del Norte.</div>
        <div><strong>Ciclo Día/Noche:</strong> Cada paso avanza 1 hora y gasta 4 de Energía. De noche (20:00–06:00) la visión baja y los enemigos pegan más fuerte.</div>
        <div><strong>Hoguera [R]:</strong> Avanza 4 horas, recupera +45 Energía y sana un 25% de Vida.</div>
        <div><strong>Combate [1–4]:</strong> [1] Ataque rápido, [2] Ataque fuerte, [3] Poción y [4] Habilidad de clase.</div>
        <div><strong>Atajos:</strong> [M] Silenciar audio · [C] Alternar filtro CRT · [Esc] Cerrar ventanas.</div>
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
  const track = resolveTrackForContext({
    screen: app.screen,
    mode: app.run?.mode,
    isNight: app.run ? isRunNight(app.run) : false,
    isBoss: Boolean(app.run?.combat?.enemy?.isBoss),
  });
  soundEngine.setTrack(track);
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

function returnToTavern(notice = 'Regresaste a El Último Rescoldo. Habla con Varek si deseas guardar tu progreso.') {
  app.tavernMode = 'hub';
  app.tavernIntroStep = null;
  app.tavernNotice = notice;
  app.screen = 'tavern';
  app.run = null;
  closeModal();
  hideTooltip();
  renderAll();
}

function returnToTitle() {
  app.screen = 'title';
  app.audioPanelOpen = false;
  app.titleIndex = hasAnySavedSlot(app.slots) ? 0 : 1;
  closeModal();
  hideTooltip();
  renderAll();
}

function startRun(
  classId = app.selectedClassId,
  gender = app.selectedGender,
  heroName = app.heroName
) {
  app.selectedClassId = classId;
  app.selectedGender = gender;
  app.meta.runs += 1;
  app.run = createRunState(app.meta, classId, Date.now(), { gender, heroName });
  app.screen = 'game';
  app.audioPanelOpen = false;
  closeModal();
  soundEngine.playSfx('ui_click');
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
      () => returnToTavern('Regresaste agotado tras el décimo día. Habla con Varek para guardar.')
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
      soundEngine.playSfx('blocked');
      run.message = 'Terreno intransitable: rodea los árboles y rocas.';
      renderAll();
    }
    return;
  }

  soundEngine.playSfx('step');
  if (!applyTimeAndEnergyStep(1, 4)) return;

  if (res.chestLoot) {
    soundEngine.playSfx('chest_loot');
    run.player.gold += res.chestLoot.gold;
    const added = addItem(run.player, res.chestLoot.itemId);
    const item = ITEMS[res.chestLoot.itemId];
    run.emote = 'happy';
    run.message = `¡Santuario! +${res.chestLoot.gold} oro y ${item.name}${added.added ? '' : ' (inventario lleno)'}.`;
  } else if (res.enteredCampfire) {
    soundEngine.playSfx('campfire');
    run.emote = 'happy';
    run.message = 'Llegas a una hoguera encendida. Puedes descansar con [R] o el botón HOGUERA.';
  } else {
    const exhaustedWord = getClassVariant(run.classId, run.gender).exhaustedLabel;
    run.emote = isNight(run.time.hour) ? 'alert' : 'normal';
    run.message = run.time.energy === 0
      ? `¡${exhaustedWord}! (-2 ATQ). Descansa en una hoguera o bebe un tónico.`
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
  syncPlayerDerivedStats(run.player, false);

  if (rest.expired) {
    run.mode = 'defeat';
    showModal(
      'SE ACABÓ EL TIEMPO',
      'Han pasado los 10 días de plazo.',
      'VOLVER A LA TABERNA',
      () => returnToTavern('Se acabó el tiempo de la expedición.')
    );
    return;
  }

  run.emote = 'happy';
  run.message = `Descansas junto a la hoguera (+${rest.hpHealed} HP, +${rest.energyRestored} Energía, +4h).`;
  soundEngine.playSfx('campfire');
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
    ${rewards.isBoss ? '<p style="color:var(--accent-gold);">Has vencido al Guardián de las Ruinas. Habla con Varek en la taberna para guardar tu hazaña.</p>' : ''}
  `;

  showModal(
    title,
    body,
    rewards.isBoss ? 'VOLVER A LA TABERNA' : 'CONTINUAR',
    () => {
      if (rewards.isBoss) {
        returnToTavern('¡Victoria en las Ruinas! Habla con Varek para guardar tu progreso.');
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
      soundEngine.playSfx('blocked');
      run.combat.log.push('No te quedan pociones en los espacios rápidos.');
      renderAll();
      return;
    }
    const itemId = run.player.potions[slotIdx];
    useCombatPotion(run.combat, run.player, itemId);
    run.player.potions[slotIdx] = null;
    run.time.energy = run.player.energy;
    run.emote = 'happy';
    soundEngine.playSfx('potion');
    renderAll();
    return;
  }

  const prevHp = run.player.hp;
  performPlayerAction(run.combat, run.player, actionType);
  run.time.energy = run.player.energy;
  syncPlayerDerivedStats(run.player, run.time.energy === 0);

  if (run.combat.lastResult?.playerDidCrit) {
    soundEngine.playSfx('crit');
  } else if (actionType === 'skill') {
    soundEngine.playSfx('skill');
  } else if (actionType === 'strong') {
    soundEngine.playSfx('attack_strong');
  } else {
    soundEngine.playSfx('attack_quick');
  }

  if (run.player.hp < prevHp) {
    run.emote = 'hurt';
    setTimeout(() => soundEngine.playSfx('player_hit'), 110);
  } else if (run.combat.lastResult?.playerDidCrit) {
    run.emote = 'happy';
  }

  renderAll();

  if (run.combat.status === 'victory') {
    setTimeout(() => soundEngine.playSfx('victory'), 180);
    handleCombatVictory();
  } else if (run.combat.status === 'defeat') {
    run.mode = 'defeat';
    setTimeout(() => soundEngine.playSfx('defeat'), 180);
    showModal(
      'DERROTA',
      `Caíste ante ${run.combat.enemy.name}. Despiertas de nuevo en la taberna con el Conocimiento obtenido.`,
      'VOLVER A LA TABERNA',
      () => returnToTavern('Has caído en combate. Puedes mejorar o hablar con Varek para guardar.')
    );
  }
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
    return;
  }

  dom.charselectScreen.classList.remove('active');

  if (app.screen === 'tavern') {
    dom.tavernScreen.classList.add('active');
    dom.gameScreen.classList.remove('active');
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
      },
      app.audio,
      {
        onUpgradeClass: (id) => {
          const up = upgradeClass(app.meta, id);
          soundEngine.playSfx(up.upgraded ? 'upgrade' : 'blocked');
          if (up.upgraded) {
            app.tavernNotice = `Nivel subido a Nv.${up.newLevel}. Habla con Varek si quieres guardar.`;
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
        soundEngine.playSfx('equip');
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

  renderTimelinePanel(dom.timelinePanel, run.time);
  renderPortraitDock(
    dom.portraitImg,
    dom.portraitEmote,
    dom.portraitDock,
    run.classId,
    run.gender,
    run.emote
  );

  dom.btnCampfire.disabled = run.mode !== 'explore';

  if (run.mode === 'combat') {
    dom.exploreViewport.classList.remove('active');
    dom.combatViewport.classList.add('active');
    renderCombatView(dom.combatViewport, run, app.combatSpeed, {
      onSpeedChange: (spd) => {
        app.combatSpeed = spd;
        soundEngine.playSfx('ui_click');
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
  soundEngine.playSfx('ui_click');
  returnToTavern();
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

window.addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') {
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
  if (key === 'escape') {
    if (app.modalOpen) {
      closeModal();
      renderAll();
      return;
    }
    if (app.audioPanelOpen) {
      app.audioPanelOpen = false;
      renderAudioControls();
      return;
    }
  }

  if (app.screen === 'title' && !app.modalOpen) {
    const disabledIds = hasAnySavedSlot(app.slots) ? [] : ['load_game'];
    if (key === 'arrowup' || key === 'w') {
      e.preventDefault();
      app.titleIndex = moveMenuSelection(TITLE_MENU_ITEMS, app.titleIndex, -1, disabledIds);
      soundEngine.playSfx('ui_click');
      updateTitleCursorDom();
      return;
    }
    if (key === 'arrowdown' || key === 's') {
      e.preventDefault();
      app.titleIndex = moveMenuSelection(TITLE_MENU_ITEMS, app.titleIndex, 1, disabledIds);
      soundEngine.playSfx('ui_click');
      updateTitleCursorDom();
      return;
    }
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
      handleTitleActivate(TITLE_MENU_ITEMS[app.titleIndex]);
      return;
    }
  }

  if (app.screen === 'tavern' && app.tavernMode === 'intro' && !app.modalOpen) {
    if (key === 'enter' || key === ' ') {
      e.preventDefault();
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
      return;
    }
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
