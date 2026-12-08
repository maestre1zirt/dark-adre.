import { CLASSES } from '../data/classes.js';
import { ITEMS } from '../data/items.js';
import { formatHour, isNight } from '../engine/time.js';
import { iconImgHtml } from './sprites.js';

export function renderStatsPanel(container, player, night) {
  container.innerHTML = `
    <div class="panel-header">
      <span>ESTADÍSTICAS</span>
      <span class="muted-text">${night ? 'NOCHE' : 'DÍA'}</span>
    </div>
    <div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('heart')}<span>VIDA</span></span>
        <span class="stat-val hp">${player.hp}/${player.maxHp}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('shield')}<span>ESCUDO</span></span>
        <span class="stat-val shield">${player.shield}/${player.maxShield}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('sword')}<span>ATAQUE</span></span>
        <span class="stat-val atk">${player.attack}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('armor_heavy')}<span>ARMADURA</span></span>
        <span class="stat-val arm">${player.armor}</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('crit')}<span>CRÍTICO</span></span>
        <span class="stat-val crit">${player.crit}%</span>
      </div>
      <div class="stat-row">
        <span class="stat-left">${iconImgHtml('gold')}<span>ORO</span></span>
        <span class="stat-val gold">${player.gold}</span>
      </div>
    </div>
  `;
}

function slotHtml(itemId, tag, attrs) {
  const item = itemId ? ITEMS[itemId] : null;
  const content = item ? iconImgHtml(item.icon, 'pixel-icon-lg', item.name) : '';
  return `
    <div class="inv-slot ${item ? 'filled' : ''}" ${attrs} data-item-id="${itemId || ''}">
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

  container.innerHTML = `
    <div>
      <div class="inv-group-label">Equipo</div>
      <div class="equip-grid">
        ${equipOrder.map(([slotKey, label]) => slotHtml(player.equipment[slotKey], label, `data-equip-slot="${slotKey}"`)).join('')}
      </div>
    </div>
    <div>
      <div class="inv-group-label">Mochila</div>
      <div class="bag-row">
        ${player.backpack.map((id, i) => slotHtml(id, `${i + 1}`, `data-bag-index="${i}"`)).join('')}
      </div>
    </div>
    <div>
      <div class="inv-group-label">Pociones</div>
      <div class="potions-col">
        ${player.potions.map((id, i) => slotHtml(id, `P${i + 1}`, `data-potion-index="${i}"`)).join('')}
      </div>
    </div>
  `;

  container.querySelectorAll('[data-bag-index]').forEach((el) => {
    el.addEventListener('click', () => handlers.onClickBackpack(Number(el.dataset.bagIndex)));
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

export function renderTimelinePanel(container, time) {
  const night = isNight(time.hour);
  const markerLeft = `${(time.hour / 24) * 100}%`;
  const energyPct = Math.round((time.energy / time.maxEnergy) * 100);

  container.innerHTML = `
    <div class="timeline-top">
      <div class="clock-box">
        ${iconImgHtml(night ? 'moon' : 'sun')}
        <span>${formatHour(time.hour)}</span>
      </div>
      <div class="days-strip">
        ${Array.from({ length: time.maxDays }, (_, idx) => {
          const dayNum = idx + 1;
          const cls = dayNum < time.day ? 'passed' : dayNum === time.day ? 'current' : '';
          return `<span class="day-pill ${cls}">${dayNum}</span>`;
        }).join('')}
      </div>
    </div>

    <div class="day-bar-wrap">
      <div class="day-bar-track">
        <div class="day-marker" style="left:${markerLeft}"></div>
      </div>
      <div class="day-ticks">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>24:00</span>
      </div>
    </div>

    <div class="energy-row">
      ${iconImgHtml('energy')}
      <div class="energy-track">
        <div class="energy-fill" style="width:${energyPct}%"></div>
        <div class="energy-text">${time.energy}/${time.maxEnergy}</div>
      </div>
    </div>
  `;
}

export function renderPortraitDock(imgEl, emoteEl, dockEl, classId, emote) {
  imgEl.src = CLASSES[classId].portrait;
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
