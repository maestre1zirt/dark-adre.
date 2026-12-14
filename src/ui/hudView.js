import { getBiomeAt } from '../data/areas.js';
import { getHeroPortrait } from '../data/classes.js';
import { getItemData } from '../data/items.js';
import { BACKPACK_SIZE, countBackpackItems } from '../engine/state.js';
import { getExploredPercent, getNearestBossObjective, getUnlockedWaystones } from '../engine/world.js';
import { iconImgHtml } from './sprites.js';

export function renderStatsPanel(container, player, biome) {
  const titleText = player.heroName ? player.heroName.toUpperCase() : 'ESTADÍSTICAS';
  const biomeLabel = biome?.shortName ? biome.shortName.toUpperCase() : 'MUNDO ABIERTO';
  container.innerHTML = `
    <div class="panel-header">
      <span>${titleText}</span>
      <span class="tier-text lucid">${biomeLabel}</span>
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
  const r = 30;

  ctx.clearRect(0, 0, w, h);

  // Aro exterior bronce/oro PC-98
  ctx.fillStyle = '#7d6448';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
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
  ctx.fillRect(cx - 1, cy - r + 2, 2, 5);
  ctx.fillStyle = '#a08c7a';
  ctx.fillRect(cx - 1, cy + r - 7, 2, 5);
  ctx.fillRect(cx - r + 2, cy - 1, 5, 2);
  ctx.fillRect(cx + r - 7, cy - 1, 5, 2);

  if (objective && playerPos) {
    const dx = objective.x - playerPos.x;
    const dy = objective.y - playerPos.y;
    const angle = Math.atan2(dy, dx);
    const tipX = Math.round(cx + Math.cos(angle) * (r - 6));
    const tipY = Math.round(cy + Math.sin(angle) * (r - 6));
    const tailX = Math.round(cx - Math.cos(angle) * 10);
    const tailY = Math.round(cy - Math.sin(angle) * 10);

    ctx.strokeStyle = '#57d9e6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    ctx.fillStyle = '#b93c3c';
    ctx.fillRect(tipX - 3, tipY - 3, 6, 6);
  } else {
    // Todos los jefes derrotados: emblema dorado
    ctx.fillStyle = '#f2d06b';
    ctx.fillRect(cx - 5, cy - 5, 10, 10);
  }

  ctx.fillStyle = '#fff4e3';
  ctx.fillRect(cx - 2, cy - 2, 4, 4);
}

function getCardinalDirection(dx, dy) {
  if (dx === 0 && dy === 0) return 'AQUÍ';
  const angle = Math.atan2(dy, dx);
  const dirs = ['E', 'SE', 'S', 'SO', 'O', 'NO', 'N', 'NE'];
  const idx = Math.round(angle / (Math.PI / 4));
  return dirs[(idx + 8) % 8];
}

export function renderExplorationCompassPanel(container, world, player, meta, handlers = {}) {
  const biome = getBiomeAt(world.playerPos.x, world.playerPos.y, world.width, world.height);
  const exploredPct = getExploredPercent(world);
  const unlockedStones = getUnlockedWaystones(world);
  const totalStones = Object.keys(world.waystones || {}).length || 6;
  const defeatedBosses = Array.isArray(meta?.defeatedBosses) ? meta.defeatedBosses : [];
  const totalBosses = Object.keys(world.bossLairs || {}).length || 3;
  const nearestBoss = getNearestBossObjective(world, defeatedBosses);

  let bossHint = 'Todos los señores han caído. Explora libremente Dark Adre.';
  if (nearestBoss && !nearestBoss.allCleared) {
    const dir = getCardinalDirection(nearestBoss.x - world.playerPos.x, nearestBoss.y - world.playerPos.y);
    bossHint = `Rastro: ${nearestBoss.bossName} (${nearestBoss.dist} pasos al ${dir})`;
  }

  container.innerHTML = `
    <div class="watch-panel compass-panel">
      <div class="watch-dial-col">
        <canvas id="compass-canvas" class="watch-canvas compass-canvas" width="84" height="84"></canvas>
      </div>
      <div class="watch-info">
        <div class="watch-header-row">
          <span class="tier-badge lucid">${biome.name.toUpperCase()}</span>
          <span class="watch-steps">${biome.recommendedLevel} · (${world.playerPos.x},${world.playerPos.y})</span>
          <span class="watch-acc">JEFES ${defeatedBosses.length}/${totalBosses}</span>
        </div>

        <div class="corruption-bar-wrap">
          <div class="corruption-track">
            <div class="corruption-fill lucid" style="width:${exploredPct}%"></div>
          </div>
          <div class="corruption-ticks">
            <span>EXPLORADO: ${exploredPct}%</span>
            <span>PIEDRAS: ${unlockedStones.length}/${totalStones}</span>
            <span>COMBATE: CARTAS</span>
          </div>
        </div>

        <div class="watch-desc compass-footer-row">
          <span>${bossHint}</span>
          <span class="compass-actions">
            <button id="btn-world-fast-travel" class="retro-btn compass-btn" type="button" ${unlockedStones.length > 0 ? '' : 'disabled'} title="Viaje rápido gratuito entre Piedras de Senda">VIAJE RÁPIDO</button>
            <button id="btn-world-tavern" class="retro-btn primary compass-btn" type="button" title="Regresar al Último Rescoldo">TABERNA</button>
          </span>
        </div>
      </div>
    </div>
  `;

  drawExplorationCompassCanvas(
    container.querySelector('#compass-canvas'),
    nearestBoss && !nearestBoss.allCleared ? nearestBoss : null,
    world.playerPos
  );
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
