import {
  compareEquipmentItem,
  getItemData,
  getItemSellPrice,
  getWeaponUpgradeInfo,
} from '../data/items.js';
import { BACKPACK_SIZE, canDropInventorySlot, countBackpackItems } from '../engine/state.js';
import { iconImgHtml } from './sprites.js';

let activeDrag = null;

export function buildComparisonHtml(candidateRef, equipment, { compact = false } = {}) {
  const item = getItemData(candidateRef);
  if (!item || item.type === 'potion') return '';
  const cmp = compareEquipmentItem(candidateRef, equipment?.[item.type] || null);
  if (!cmp) return '';

  const rowClass = compact ? 'cmp-row compact' : 'cmp-row';
  if (cmp.sameItem) {
    return `<div class="${rowClass}"><span class="cmp-chip neutral">EQUIPADO ACTUALMENTE</span></div>`;
  }

  const vsLabel = cmp.equippedName ? `VS. ${cmp.equippedName.toUpperCase()}:` : 'VS. RANURA VACÍA:';
  if (cmp.deltas.length === 0) {
    return `
      <div class="${rowClass}">
        <span class="cmp-vs">${vsLabel}</span>
        <span class="cmp-chip neutral">MISMAS STATS</span>
      </div>
    `;
  }

  return `
    <div class="${rowClass}">
      <span class="cmp-vs">${vsLabel}</span>
      ${cmp.deltas
        .map(
          (d) =>
            `<span class="cmp-chip ${d.delta > 0 ? 'pos' : 'neg'}">${d.label} ${d.sign}${d.delta}${d.suffix}</span>`
        )
        .join('')}
    </div>
  `;
}

const TYPE_LABELS = {
  amulet: 'AMULETO',
  armor: 'ARMADURA',
  weapon: 'ARMA',
  ring: 'ANILLO',
  potion: 'POCIÓN',
};

const EQUIP_LAYOUT = [
  { key: 'amulet', tag: 'AMU', label: 'Amuleto' },
  { key: 'armor', tag: 'COR', label: 'Armadura' },
  { key: 'weapon', tag: 'ARM', label: 'Arma' },
  { key: 'ring', tag: 'ANI', label: 'Anillo' },
];

function isSelected(selected, container, key) {
  return Boolean(selected && selected.container === container && selected.key === key);
}

function renderSlotBox(itemId, tag, container, key, selected, extraAttrs = '') {
  const item = itemId ? getItemData(itemId) : null;
  const active = isSelected(selected, container, key);
  const content = item ? iconImgHtml(item.icon, 'pixel-icon-lg', item.name) : '';
  const plusBadge =
    item && item.upgradeLevel > 0 ? `<span class="inv-slot-plus">+${item.upgradeLevel}</span>` : '';
  const rarityClass = item ? `rarity-${item.rarityKey}` : '';
  return `
    <button
      type="button"
      class="inv-slot modal-slot ${item ? 'filled' : ''} ${rarityClass} ${active ? 'selected' : ''}"
      data-inv-container="${container}"
      data-inv-key="${key}"
      draggable="${item ? 'true' : 'false'}"
      ${extraAttrs}
      title="${item ? item.name : 'Vacío'}"
    >
      ${plusBadge}
      ${content}
      <span class="inv-slot-tag">${tag}</span>
    </button>
  `;
}

function resolveSelectedItemId(state) {
  const sel = state.selected;
  if (!sel) return null;
  if (sel.container === 'equipment') return state.equipment?.[sel.key] || null;
  if (sel.container === 'potions') return state.potions?.[Number(sel.key)] || null;
  if (sel.container === 'backpack') return state.backpack?.[Number(sel.key)] || null;
  return null;
}

function buildDetailHtml(state, bagFull) {
  const sel = state.selected;
  const itemId = resolveSelectedItemId(state);
  const item = itemId ? getItemData(itemId) : null;
  const inValley = state.mode === 'explore' || state.mode === 'combat';
  const isTavern = state.mode === 'tavern';

  if (!sel || !item) {
    return `
      <div class="inv-detail-empty">
        Selecciona cualquier objeto equipado, poción rápida (P1/P2) o espacio de tu Mochila para ver sus detalles${isTavern ? ', equiparlo o forjar tus armas con Oro' : ' y gestionarlo'}.
      </div>
    `;
  }

  const typeLabel = TYPE_LABELS[item.type] || item.type.toUpperCase();
  const buttons = [];
  const sellPrice = getItemSellPrice(item.ref);

  if (sel.container === 'backpack') {
    if (item.type === 'potion') {
      buttons.push(
        `<button class="retro-btn primary" data-inv-act="use" type="button" ${inValley ? '' : 'disabled title="Solo usable al explorar o combatir"'}>${inValley ? 'USAR' : 'USAR (VALLE)'}</button>`
      );
      buttons.push(
        `<button class="retro-btn" data-inv-act="to-quick" data-quick-slot="0" type="button">PONER EN P1</button>`
      );
      buttons.push(
        `<button class="retro-btn" data-inv-act="to-quick" data-quick-slot="1" type="button">PONER EN P2</button>`
      );
    } else {
      buttons.push(
        `<button class="retro-btn primary" data-inv-act="equip" type="button">EQUIPAR</button>`
      );
    }
    if (isTavern) {
      buttons.push(
        `<button class="retro-btn sell-btn" data-inv-act="sell" type="button">VENDER (+${sellPrice} ORO)</button>`
      );
    } else {
      buttons.push(
        `<button class="retro-btn danger" data-inv-act="discard" type="button">TIRAR</button>`
      );
    }
  } else if (sel.container === 'equipment') {
    buttons.push(
      `<button class="retro-btn primary" data-inv-act="unequip" type="button" ${bagFull ? 'disabled title="Mochila llena (12/12)"' : ''}>DESEQUIPAR</button>`
    );
  } else if (sel.container === 'potions') {
    buttons.push(
      `<button class="retro-btn primary" data-inv-act="use" type="button" ${inValley ? '' : 'disabled title="Solo usable al explorar o combatir"'}>${inValley ? 'USAR' : 'USAR (VALLE)'}</button>`
    );
    buttons.push(
      `<button class="retro-btn" data-inv-act="to-bag" type="button" ${bagFull ? 'disabled title="Mochila llena (12/12)"' : ''}>A MOCHILA</button>`
    );
    if (isTavern) {
      buttons.push(
        `<button class="retro-btn sell-btn" data-inv-act="sell" type="button">VENDER (+${sellPrice} ORO)</button>`
      );
    } else {
      buttons.push(
        `<button class="retro-btn danger" data-inv-act="discard" type="button">TIRAR</button>`
      );
    }
  }

  if (isTavern && item.type === 'weapon') {
    const forge = getWeaponUpgradeInfo(item.ref);
    if (forge.canUpgrade) {
      const canAfford = (state.gold ?? 0) >= forge.cost;
      buttons.push(
        `<button class="retro-btn forge-btn" data-inv-act="forge" type="button" ${canAfford ? '' : 'disabled title="Oro insuficiente"'}>FORJAR +${forge.nextLevel} (${forge.cost} ORO)</button>`
      );
    } else if (forge.reason === 'max_level') {
      buttons.push(`<span class="forge-max-tag">FORJA MÁX. +${forge.maxLevel}</span>`);
    }
  }

  if (isTavern && sel.container === 'equipment') {
    buttons.push(`<span class="inv-sell-hint">Desequipa primero para vender</span>`);
  }

  const compareHtml =
    sel.container === 'backpack' && item.type !== 'potion'
      ? buildComparisonHtml(item.ref, state.equipment)
      : '';

  return `
    <div class="inv-detail-card">
      <div class="inv-detail-top">
        ${iconImgHtml(item.icon, 'pixel-icon-lg', item.name)}
        <div class="inv-detail-info">
          <div class="inv-detail-name rarity-text-${item.rarityKey}">${item.name.toUpperCase()}</div>
          <div class="inv-detail-meta">${typeLabel} · <span class="rarity-text-${item.rarityKey}">${item.rarityLabel}</span></div>
        </div>
      </div>
      <div class="inv-detail-desc">${item.description}</div>
      ${compareHtml}
      <div class="inv-action-row">
        ${buttons.join('')}
      </div>
    </div>
  `;
}

export function renderInventoryModal(overlay, state, handlers) {
  const usedSlots = countBackpackItems(state.backpack);
  const bagFull = usedSlots >= BACKPACK_SIZE;
  const stats = state.stats || {};
  const hpDisplay =
    typeof stats.hp === 'number' ? `${stats.hp}/${stats.maxHp}` : `${stats.maxHp || 0}`;

  overlay.innerHTML = `
    <div class="modal-card inventory-modal">
      <div class="inv-modal-header">
        <div>
          <div class="modal-title" style="margin-bottom:2px;text-align:left;">MOCHILA Y EQUIPO — ${(state.heroName || 'HÉROE').toUpperCase()}</div>
          <div class="inv-modal-sub">${state.classTitle || ''} · ESPACIOS ${usedSlots}/${BACKPACK_SIZE} · ${state.gold ?? 0} ORO</div>
        </div>
        <div style="display:flex;gap:6px;">
          ${state.mode === 'tavern' ? '<button id="inv-open-shop-btn" class="retro-btn primary" type="button">IR A TIENDA</button>' : ''}
          <button id="inv-modal-close-btn" class="retro-btn" type="button">CERRAR [I]</button>
        </div>
      </div>

      <div class="inv-modal-body">
        <div class="inv-modal-left">
          <div class="inv-section-box">
            <div class="inv-group-label">Equipo Puesto</div>
            <div class="equip-grid modal-equip-grid">
              ${EQUIP_LAYOUT.map(({ key, tag }) =>
                renderSlotBox(state.equipment?.[key], tag, 'equipment', key, state.selected)
              ).join('')}
            </div>
          </div>

          <div class="inv-section-box">
            <div class="inv-group-label">Ranuras Rápidas</div>
            <div class="inv-quick-row">
              ${(state.potions || [null, null])
                .map((id, idx) => renderSlotBox(id, `P${idx + 1}`, 'potions', idx, state.selected))
                .join('')}
            </div>
          </div>

          <div class="inv-section-box inv-mini-stats">
            <div class="inv-group-label">Atributos Reales</div>
            <div class="inv-mini-stat-grid">
              <span>HP <b>${hpDisplay}</b></span>
              <span>ARM <b>${stats.armor ?? 0}</b></span>
              <span>ATQ <b>${stats.attack ?? 0}</b></span>
              <span>SUE <b>${stats.luck ?? 0}%</b></span>
              <span>ADAPT <b>${stats.adaptation ?? 0}</b></span>
              <span>ORO <b>${state.gold ?? 0}</b></span>
            </div>
          </div>
        </div>

        <div class="inv-modal-right">
          <div class="inv-section-box">
            <div class="inv-bag-head">
              <span class="inv-group-label" style="margin-bottom:0;">Mochila (${usedSlots}/${BACKPACK_SIZE})</span>
              <div style="display:flex;align-items:center;gap:8px;">
                <span class="muted-text" style="font-size:14px;">[E / X] Rápido · [Tab / LB-RB] Acciones</span>
                <button id="inv-sort-btn" class="retro-btn inv-sort-btn" type="button" ${usedSlots < 2 ? 'disabled' : ''} title="Ordenar mochila por tipo y rareza">ORDENAR</button>
              </div>
            </div>
            <div class="inv-bag-grid-12">
              ${Array.from({ length: BACKPACK_SIZE }, (_, idx) =>
                renderSlotBox(state.backpack?.[idx], `${idx + 1}`, 'backpack', idx, state.selected)
              ).join('')}
            </div>
          </div>

          <div class="inv-detail-panel">
            ${buildDetailHtml(state, bagFull)}
            ${state.statusMsg ? `<div class="inv-modal-status">${state.statusMsg}</div>` : ''}
          </div>
        </div>
      </div>
    </div>
  `;

  overlay.classList.remove('hidden');

  overlay.querySelector('#inv-open-shop-btn')?.addEventListener('click', () => {
    handlers.onOpenShop?.();
  });

  overlay.querySelector('#inv-modal-close-btn')?.addEventListener('click', () => {
    handlers.onClose();
  });

  overlay.querySelector('#inv-sort-btn')?.addEventListener('click', () => {
    handlers.onSortBackpack?.();
  });

  const dragTargetState = {
    equipment: state.equipment,
    backpack: state.backpack,
    potions: state.potions,
  };

  function clearDragVisuals() {
    overlay.querySelectorAll('.inv-slot.modal-slot').forEach((node) => {
      node.classList.remove('is-dragging', 'drop-valid', 'drop-invalid');
    });
  }

  overlay.querySelectorAll('[data-inv-container]').forEach((el) => {
    const container = el.dataset.invContainer;
    const rawKey = el.dataset.invKey;
    const key = container === 'equipment' ? rawKey : Number(rawKey);
    const loc = { container, key };

    el.addEventListener('click', () => {
      handlers.onSelect(loc);
    });

    el.addEventListener('dblclick', () => {
      handlers.onQuickAction?.(loc);
    });

    el.addEventListener('dragstart', (e) => {
      if (!el.classList.contains('filled')) {
        e.preventDefault();
        return;
      }
      activeDrag = loc;
      el.classList.add('is-dragging');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', `${container}:${key}`);
      }
    });

    el.addEventListener('dragend', () => {
      activeDrag = null;
      clearDragVisuals();
    });

    el.addEventListener('dragover', (e) => {
      if (!activeDrag) return;
      e.preventDefault();
      if (activeDrag.container === loc.container && String(activeDrag.key) === String(loc.key)) {
        return;
      }
      const check = canDropInventorySlot(dragTargetState, activeDrag, loc);
      el.classList.toggle('drop-valid', check.ok);
      el.classList.toggle('drop-invalid', !check.ok);
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = check.ok ? 'move' : 'none';
      }
    });

    el.addEventListener('dragleave', () => {
      el.classList.remove('drop-valid', 'drop-invalid');
    });

    el.addEventListener('drop', (e) => {
      e.preventDefault();
      const from = activeDrag;
      activeDrag = null;
      clearDragVisuals();
      if (!from) return;
      if (from.container === loc.container && String(from.key) === String(loc.key)) return;
      handlers.onMoveSlot?.(from, loc);
    });
  });

  overlay.querySelector('[data-inv-act="equip"]')?.addEventListener('click', () => {
    if (state.selected?.container === 'backpack') {
      handlers.onEquip(Number(state.selected.key));
    }
  });

  overlay.querySelector('[data-inv-act="unequip"]')?.addEventListener('click', () => {
    if (state.selected?.container === 'equipment') {
      handlers.onUnequip(state.selected.key);
    }
  });

  overlay.querySelector('[data-inv-act="use"]')?.addEventListener('click', () => {
    if (!state.selected) return;
    if (state.selected.container === 'backpack' || state.selected.container === 'potions') {
      handlers.onUsePotion(state.selected.container, Number(state.selected.key));
    }
  });

  overlay.querySelectorAll('[data-inv-act="to-quick"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.selected?.container === 'backpack') {
        handlers.onMoveToQuick(Number(state.selected.key), Number(btn.dataset.quickSlot));
      }
    });
  });

  overlay.querySelector('[data-inv-act="to-bag"]')?.addEventListener('click', () => {
    if (state.selected?.container === 'potions') {
      handlers.onMoveToBag(Number(state.selected.key));
    }
  });

  overlay.querySelector('[data-inv-act="discard"]')?.addEventListener('click', () => {
    if (!state.selected) return;
    handlers.onDiscard(state.selected.container, Number(state.selected.key));
  });

  overlay.querySelector('[data-inv-act="sell"]')?.addEventListener('click', () => {
    if (!state.selected || !handlers.onSell) return;
    handlers.onSell(state.selected.container, Number(state.selected.key));
  });

  overlay.querySelector('[data-inv-act="forge"]')?.addEventListener('click', () => {
    if (!state.selected || !handlers.onForge) return;
    handlers.onForge(state.selected.container, state.selected.key);
  });
}
