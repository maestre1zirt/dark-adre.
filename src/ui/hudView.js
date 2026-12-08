import { getHeroPortrait } from '../data/classes.js';
import { getItemData } from '../data/items.js';
import { getCorruptionPercent, getCorruptionTier } from '../engine/corruption.js';
import { BACKPACK_SIZE, countBackpackItems } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

export function renderStatsPanel(container, player, tier) {
  const titleText = player.heroName ? player.heroName.toUpperCase() : 'ESTADÍSTICAS';
  const tierLabel = tier ? tier.label : 'LÚCIDO';
  container.innerHTML = `
    <div class="panel-header">
      <span>${titleText}</span>
      <span class="tier-text ${tier?.id || 'lucid'}">${tierLabel}</span>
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
        <span class="stat-left">${iconImgHtml('adaptation')}<span>ADAPTACIÓN</span></span>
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

function drawCorruptionWatchCanvas(canvas, percent, tierId) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const w = canvas.width;
  const h = canvas.height;
  const cx = Math.floor(w / 2);
  const cy = Math.floor(h / 2);
  const r = 28;

  ctx.clearRect(0, 0, w, h);

  // Correas de cuero arriba y abajo
  ctx.fillStyle = '#3c221d';
  ctx.fillRect(cx - 10, 2, 20, 16);
  ctx.fillRect(cx - 10, h - 18, 20, 16);
  ctx.fillStyle = '#5c362c';
  ctx.fillRect(cx - 8, 4, 16, 12);
  ctx.fillRect(cx - 8, h - 16, 16, 12);

  // Corona lateral derecha del reloj
  ctx.fillStyle = '#b58d46';
  ctx.fillRect(cx + r + 1, cy - 4, 5, 8);

  // Bisel dorado PC-98
  ctx.fillStyle = '#7d6448';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#d4a957';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
  ctx.fill();

  // Esfera interior oscura
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = '#12080c';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Líquido de corrupción subiendo desde abajo
  const fillHeight = Math.round(((r * 2) * percent) / 100);
  if (fillHeight > 0) {
    ctx.fillStyle = tierId === 'abyss' || tierId === 'consumed' ? '#b92638' : '#7b2238';
    ctx.fillRect(cx - r, cy + r - fillHeight, r * 2, fillHeight);
    ctx.fillStyle = '#d95367';
    ctx.fillRect(cx - r, cy + r - fillHeight, r * 2, 2);
  }
  ctx.restore();

  // Marcas horarias (12, 3, 6, 9)
  ctx.fillStyle = '#dec2a6';
  ctx.fillRect(cx - 1, cy - r + 2, 2, 4);
  ctx.fillRect(cx - 1, cy + r - 6, 2, 4);
  ctx.fillRect(cx - r + 2, cy - 1, 4, 2);
  ctx.fillRect(cx + r - 6, cy - 1, 4, 2);

  // Aguja corrupta girando según el % de corrupción
  const angle = -Math.PI / 2 + (percent / 100) * Math.PI * 2;
  const handLen = r - 7;
  const hx = Math.round(cx + Math.cos(angle) * handLen);
  const hy = Math.round(cy + Math.sin(angle) * handLen);
  ctx.strokeStyle = '#fff4e3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  ctx.fillStyle = '#d4a957';
  ctx.fillRect(cx - 2, cy - 2, 4, 4);
}

export function renderCorruptionWatchPanel(container, corruption, adaptation = 0) {
  const percent = getCorruptionPercent(corruption);
  const tier = getCorruptionTier(corruption, adaptation);

  const drainLabel =
    tier.drainInterval === 0
      ? 'sin pérdida de HP'
      : tier.drainInterval === 1
        ? '-1 HP/paso'
        : `-1 HP/${tier.drainInterval} pasos`;

  const effectSummary =
    tier.id === 'abyss'
      ? `Niebla letal: +25% Daño, ${drainLabel}, brotan enemigos (+2 Conoc.)`
      : tier.id === 'corrupted'
        ? `Niebla densa: +15% Daño, ${drainLabel} (+1 Conoc. y +35% Oro)`
        : 'Aire respirable: 100% Precisión. Regresa a la Taberna o busca una hoguera.';

  container.innerHTML = `
    <div class="watch-panel">
      <div class="watch-dial-col">
        <canvas id="watch-canvas" class="watch-canvas" width="84" height="84"></canvas>
      </div>
      <div class="watch-info">
        <div class="watch-header-row">
          <span class="tier-badge ${tier.id}">${tier.label}</span>
          <span class="watch-steps">${corruption.stepsLeft}/${corruption.maxSteps} PASOS</span>
          <span class="watch-acc">PREC ${tier.accuracy}%</span>
        </div>

        <div class="corruption-bar-wrap">
          <div class="corruption-track">
            <div class="corruption-fill ${tier.id}" style="width:${percent}%"></div>
            <div class="corruption-marker" style="left:35%" title="35% Corrompido"></div>
            <div class="corruption-marker" style="left:70%" title="70% Abismo"></div>
          </div>
          <div class="corruption-ticks">
            <span>0% LÚCIDO</span>
            <span>35% CORROMPIDO</span>
            <span>70% ABISMO</span>
            <span>100% MUERTE</span>
          </div>
        </div>

        <div class="watch-desc">${effectSummary}</div>
      </div>
    </div>
  `;

  drawCorruptionWatchCanvas(container.querySelector('#watch-canvas'), percent, tier.id);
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
