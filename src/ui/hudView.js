import { WORLD_BIOME_ORDER, getBiomeAt } from '../data/areas.js';
import { getCampfireBlessing } from '../data/cards.js';
import { getHeroPortrait } from '../data/classes.js';
import { getItemData } from '../data/items.js';
import { BACKPACK_SIZE, countBackpackItems, getActiveDeck } from '../engine/state.js';
import {
  getExploredPercent,
  getNearestBossObjective,
  getUnlockedWaystones,
  getWaystoneList,
} from '../engine/world.js';
import { iconImgHtml } from './sprites.js';

export function renderStatsPanel(container, player, biome) {
  const titleText = player.heroName ? player.heroName.toUpperCase() : 'ESTADÍSTICAS';
  const levelLabel = biome?.recommendedLevel ? biome.recommendedLevel.toUpperCase() : 'MUNDO ABIERTO';
  container.innerHTML = `
    <div class="panel-header">
      <span>${titleText}</span>
      <span class="tier-text lucid">${levelLabel}</span>
    </div>
    <div class="stats-rows">
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('heart')}<span>VIDA</span></span>
        <span class="stat-val hp">${player.hp}/${player.maxHp}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('armor_heavy')}<span>ARMADURA</span></span>
        <span class="stat-val arm">${player.armor}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('sword')}<span>ATAQUE</span></span>
        <span class="stat-val atk">${player.attack}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('crit')}<span>SUERTE</span></span>
        <span class="stat-val crit">${player.luck}%</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('adaptation')}<span>EXPLORACIÓN</span></span>
        <span class="stat-val adapt">${player.adaptation || 0}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('gold')}<span>ORO</span></span>
        <span class="stat-val gold">${player.gold}</span>
      </div>
    </div>
  `;
}

function slotHtml(itemId, tag, attrs) {
  const item = itemId ? getItemData(itemId) : null;
  const content = item ? iconImgHtml(item.icon, 'pixel-icon-lg', item.name) : '';
  const plusBadge =
    item && item.upgradeLevel > 0 ? `<span class="inv-slot-plus">+${item.upgradeLevel}</span>` : '';
  const rarityClass = item ? `rarity-${item.rarityKey}` : '';
  return `
    <div class="inv-slot ${item ? 'filled' : ''} ${rarityClass}" ${attrs} data-item-id="${itemId || ''}">
      ${plusBadge}
      ${content}
      <span class="inv-slot-tag">${tag}</span>
    </div>
  `;
}

export function renderInventoryPanel(container, player, handlers) {
  const equipOrder = [
    ['amulet', 'AMU'],
    ['armor', 'COR'],
    ['weapon', 'ARM'],
    ['ring', 'ANI'],
  ];
  const bagUsed = countBackpackItems(player.backpack);
  const bagFull = bagUsed >= BACKPACK_SIZE;

  container.innerHTML = `
    <div>
      <div class="inv-group-label">Equipo</div>
      <div class="equip-grid">
        ${equipOrder.map(([slotKey, label]) => slotHtml(player.equipment[slotKey], label, `data-equip-slot="${slotKey}"`)).join('')}
      </div>
    </div>
    <div class="hud-backpack-col">
      <div class="inv-group-label">Inventario</div>
      <button id="btn-open-backpack" class="hud-backpack-btn ${bagFull ? 'is-full' : ''}" type="button" title="Abrir Mochila y Equipo [I]">
        ${iconImgHtml('backpack', 'pixel-icon-lg', 'Mochila')}
        <span class="hud-bag-title">MOCHILA [I]</span>
        <span class="hud-bag-count">${bagUsed}/${BACKPACK_SIZE}</span>
      </button>
    </div>
    <div>
      <div class="inv-group-label">Pociones</div>
      <div class="potions-col">
        ${player.potions.map((id, i) => slotHtml(id, `P${i + 1}`, `data-potion-index="${i}"`)).join('')}
      </div>
    </div>
  `;

  container.querySelector('#btn-open-backpack')?.addEventListener('click', () => {
    handlers.onOpenInventory(null);
  });

  container.querySelectorAll('[data-equip-slot]').forEach((el) => {
    el.addEventListener('click', () =>
      handlers.onOpenInventory({ container: 'equipment', key: el.dataset.equipSlot })
    );
  });

  container.querySelectorAll('[data-potion-index]').forEach((el) => {
    el.addEventListener('click', () => handlers.onClickPotion(Number(el.dataset.potionIndex)));
  });

  container.querySelectorAll('.inv-slot.filled').forEach((el) => {
    el.addEventListener('mouseenter', (e) => handlers.onShowTooltip(e, el.dataset.itemId));
    el.addEventListener('mousemove', (e) => handlers.onMoveTooltip(e));
    el.addEventListener('mouseleave', () => handlers.onHideTooltip());
  });
}

function drawExplorationCompassCanvas(canvas, objective, playerPos) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const w = canvas.width;
  const h = canvas.height;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const r = Math.max(10, Math.floor(Math.min(w, h) / 2) - 5);

  ctx.clearRect(0, 0, w, h);

  // Aro exterior bronce/oro PC-98
  ctx.fillStyle = '#7d6448';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4a957';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#12080c';
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.fill();

  // Marcas cardinales N/S/E/O
  ctx.fillStyle = '#e7c468';
  ctx.fillRect(cx - 1, cy - r + 1, 2, 3);
  ctx.fillStyle = '#a08c7a';
  ctx.fillRect(cx - 1, cy + r - 4, 2, 3);
  ctx.fillRect(cx - r + 1, cy - 1, 3, 2);
  ctx.fillRect(cx + r - 4, cy - 1, 3, 2);

  if (objective && playerPos) {
    const dx = objective.x - playerPos.x;
    const dy = objective.y - playerPos.y;
    const angle = Math.atan2(dy, dx);
    const tipX = Math.round(cx + Math.cos(angle) * (r - 4));
    const tipY = Math.round(cy + Math.sin(angle) * (r - 4));
    const tailLen = Math.max(4, Math.floor(r * 0.38));
    const tailX = Math.round(cx - Math.cos(angle) * tailLen);
    const tailY = Math.round(cy - Math.sin(angle) * tailLen);

    ctx.strokeStyle = '#57d9e6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = '#b93c3c';
    ctx.fillRect(tipX - 2, tipY - 2, 4, 4);
  } else {
    ctx.fillStyle = '#f2d06b';
    ctx.fillRect(cx - 4, cy - 4, 8, 8);
  }

  ctx.fillStyle = '#fff4e3';
  ctx.fillRect(cx - 1, cy - 1, 3, 3);
}

function getCardinalDirection(dx, dy) {
  if (dx === 0 && dy === 0) return 'AQUÍ';
  const angle = Math.atan2(dy, dx);
  const dirs = ['E', 'SE', 'S', 'SO', 'O', 'NO', 'N', 'NE'];
  const idx = Math.round(angle / (Math.PI / 4));
  return dirs[(idx + 8) % 8];
}

export function renderExplorationCompassPanel(container, world, player, meta, handlers = {}) {
  if (!container) return;
  const biome = getBiomeAt(world.playerPos.x, world.playerPos.y, world.width, world.height);
  const exploredPct = getExploredPercent(world);
  const unlockedStones = getUnlockedWaystones(world);
  const totalStones = getWaystoneList(world).length || 4;
  const unlockedRegionsCount = WORLD_BIOME_ORDER.filter((id) => Boolean(world.unlockedRegions?.[id])).length;
  const defeatedBosses = Array.isArray(meta?.defeatedBosses) ? meta.defeatedBosses : [];
  const totalBosses = Object.keys(world.bossLairs || {}).length || 3;
  const nearestBoss = getNearestBossObjective(world, defeatedBosses);
  const deckSize = getActiveDeck(meta, player?.classId).length;
  const activeBlessing = handlers.campfireBlessing ? getCampfireBlessing(handlers.campfireBlessing) : null;

  let bossHint = 'Todos los señores han caído. Explora libremente Dark Adre.';
  if (nearestBoss && !nearestBoss.allCleared) {
    const dir = getCardinalDirection(nearestBoss.x - world.playerPos.x, nearestBoss.y - world.playerPos.y);
    bossHint = `Rastro: ${nearestBoss.bossName} (${nearestBoss.dist} pasos al ${dir})`;
  }

  container.innerHTML = `
    <div class="compass-panel compass-bar-compact">
      <div class="watch-dial-col">
        <canvas id="compass-canvas" class="compass-canvas" width="44" height="44"></canvas>
      </div>
      <div class="compass-info-col">
        <div class="compass-top-row">
          <span class="tier-badge lucid">${biome.shortName.toUpperCase()}</span>
          ${
            activeBlessing
              ? `<span class="tier-badge blessing-badge" title="${activeBlessing.desc}">🔥 ${activeBlessing.shortLabel}</span>`
              : ''
          }
          <span class="compass-meta">(${world.playerPos.x},${world.playerPos.y})</span>
          <span class="compass-meta">ATALAYAS ${unlockedRegionsCount}/4</span>
          <span class="compass-meta">JEFES ${defeatedBosses.length}/${totalBosses}</span>
          <span class="compass-meta">PIEDRAS ${unlockedStones.length}/${totalStones}</span>
          <span class="compass-meta">${exploredPct}%</span>
        </div>
        <div class="corruption-track compass-track-thin">
          <div class="corruption-fill lucid" style="width:${exploredPct}%"></div>
        </div>
        <div class="compass-boss-hint">${bossHint}</div>
      </div>
      <div class="compass-actions">
        <button id="btn-world-deck" class="retro-btn compass-btn" type="button" title="Abrir Grimorio y Constructor de Mazo [I]">MI MAZO [I] (${deckSize})</button>
        <button id="btn-world-fast-travel" class="retro-btn compass-btn" type="button" ${unlockedStones.length > 0 ? '' : 'disabled'} title="Viaje rápido gratuito entre Piedras de Senda">VIAJE RÁPIDO</button>
        <button id="btn-world-tavern" class="retro-btn primary compass-btn" type="button" title="Regresar al Último Rescoldo">TABERNA</button>
      </div>
    </div>
  `;

  drawExplorationCompassCanvas(
    container.querySelector('#compass-canvas'),
    nearestBoss && !nearestBoss.allCleared ? nearestBoss : null,
    world.playerPos
  );
  container.querySelector('#btn-world-deck')?.addEventListener('click', () => (handlers.onOpenDeckBuilder ? handlers.onOpenDeckBuilder() : handlers.onOpenInventory?.()));
  container.querySelector('#btn-world-fast-travel')?.addEventListener('click', () => handlers.onOpenFastTravel?.());
  container.querySelector('#btn-world-tavern')?.addEventListener('click', () => handlers.onReturnTavern?.());
}

export function renderCorruptionWatchPanel(container, worldOrCorruption, playerOrAdapt, meta, handlers) {
  if (worldOrCorruption?.tiles) {
    renderExplorationCompassPanel(container, worldOrCorruption, playerOrAdapt, meta, handlers);
  }
}

export function renderPortraitDock(imgEl, emoteEl, dockEl, classId, gender, emote) {
  imgEl.src = getHeroPortrait(classId, gender);
  const emoteMap = {
    normal: '',
    alert: '!',
    happy: '★',
    hurt: '✕',
  };
  emoteEl.textContent = emoteMap[emote] || '';
  if (emote === 'hurt') {
    dockEl.classList.remove('shake');
    void dockEl.offsetWidth;
    dockEl.classList.add('shake');
  }
}
