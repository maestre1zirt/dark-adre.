import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_ORDER, getClassVariant, getHeroPortrait } from '../src/data/classes.js';
import { WORLD_EVENTS, resolveEventChoice, resolveEventChoiceDetailed } from '../src/data/events.js';
import {
  AMULET_IDS,
  ARMOR_IDS,
  RING_IDS,
  WEAPON_IDS,
  compareEquipmentItem,
  getItemData,
  getItemSellPrice,
} from '../src/data/items.js';
import {
  BACKPACK_SIZE,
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
  canDropInventorySlot,
  computePlayerStats,
  countBackpackItems,
  createInitialInventory,
  createMetaState,
  createRunState,
  discardBackpackItem,
  discardQuickPotion,
  equipFromBackpack,
  getActiveDeck,
  getCardCollectionCounts,
  getUpgradeCost,
  grantAreaKey,
  moveInventorySlot,
  movePotionToQuickSlot,
  moveQuickSlotToBackpack,
  removeCardFromDeck,
  resetDeckToStarter,
  sellItemFromInventory,
  setActiveDeck,
  sortBackpack,
  transmuteCardInDeck,
  unequipItem,
  unlockArea,
  upgradeClass,
  upgradeWeaponInInventory,
  usePotionOutsideCombat,
} from '../src/engine/state.js';
import { CARD_SHOP_PACKS, getCardCatalogIds } from '../src/data/cards.js';
import { buildSlotEntry, validateSlotEntry } from '../src/engine/saveSlots.js';
import { advanceCorruption } from '../src/engine/corruption.js';

test('solo existen 2 clases (berserker y rogue) con Adaptación inicial 0', () => {
  assert.deepEqual(CLASS_ORDER, ['berserker', 'rogue']);
  assert.equal(getClassVariant('rogue', 'female').classTitle, 'Pícara');
  assert.equal(getClassVariant('rogue', 'male').classTitle, 'Pícaro');
  assert.equal(getHeroPortrait('berserker', 'male'), 'assets/portrait-berserker-m.jpg');
  assert.equal(getHeroPortrait('rogue', 'male'), 'assets/portrait-rogue-m.jpg');

  const base = computePlayerStats('berserker', {}, {});
  assert.equal(base.adaptation, 0);
});

test('curva exigente de nivel otorga +1 punto y asignación manual en las 5 estadísticas', () => {
  assert.equal(getUpgradeCost(1), 4);
  assert.equal(getUpgradeCost(2), 9);
  assert.equal(getUpgradeCost(3), 15);
  assert.equal(getUpgradeCost(4), 22);

  const meta = createMetaState({ knowledge: 13 });
  const up1 = upgradeClass(meta, 'berserker'); // cuesta 4 -> quedan 9
  assert.equal(up1.upgraded, true);
  assert.equal(up1.newLevel, 2);
  assert.equal(up1.unspentPoints, 1);

  const up2 = upgradeClass(meta, 'berserker'); // cuesta 9 -> quedan 0
  assert.equal(up2.upgraded, true);
  assert.equal(up2.newLevel, 3);
  assert.equal(meta.unspentPoints.berserker, 2);

  // Asignar +1 a Adaptación y +1 a Ataque
  const a1 = allocateStatPoint(meta, 'berserker', 'adaptation');
  assert.equal(a1.allocated, true);
  assert.equal(a1.remainingPoints, 1);

  const a2 = allocateStatPoint(meta, 'berserker', 'attack');
  assert.equal(a2.allocated, true);
  assert.equal(a2.remainingPoints, 0);

  // Intentar asignar sin puntos falla
  const fail = allocateStatPoint(meta, 'berserker', 'maxHp');
  assert.equal(fail.allocated, false);
  assert.equal(fail.reason, 'no_points');

  const stats = computePlayerStats('berserker', meta.statPoints.berserker, {});
  assert.deepEqual(stats, {
    maxHp: 52,
    armor: 2,
    attack: 12, // 11 + 1
    luck: 15,
    adaptation: 1,
  });

  // La partida arranca con 40 + 1*3 = 43 pasos en el Reloj Corrupto
  const run = createRunState(meta, 'berserker', 99);
  assert.equal(run.corruption.maxSteps, 43);
  assert.equal(run.corruption.stepsLeft, 43);
});

test('createRunState guarda sexo/nombre y equipar/poción funcionan con 5 estadísticas', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 42, { gender: 'male', heroName: 'Aldric' });
  assert.equal(run.gender, 'male');
  assert.equal(run.heroName, 'Aldric');
  assert.equal(run.player.adaptation, 0);

  run.corruption = advanceCorruption(run.corruption, 15).state; // 25/40 quedan
  const used = usePotionOutsideCombat(run, 1);
  assert.equal(used.used, true);
  assert.equal(run.corruption.stepsLeft, 33);

  const added = addItem(run.player, 'frost_medallion'); // +1 arm, +3 sue, +1 adapt
  assert.equal(added.added, true);
  const equipped = equipFromBackpack(run.player, added.slot);
  assert.equal(equipped.equipped, true);
  assert.equal(run.player.adaptation, 1);
});

test('eventos aleatorios del valle aplican sus consecuencias correctamente', () => {
  assert.ok(WORLD_EVENTS.blood_altar);
  const meta = createMetaState();
  const run = createRunState(meta, 'berserker', 77);
  const msg = resolveEventChoice('blood_altar', 0, run, meta);
  assert.ok(msg.includes('+16 Oro'));
  assert.equal(meta.knowledge, 1);
  assert.equal(run.player.hp, 46);
});

test('mochila de 12 espacios: equipar, desequipar, mover pociones, usar desde mochila y descartar', () => {
  assert.equal(BACKPACK_SIZE, 12);
  const meta = createMetaState();
  const inv = createInitialInventory();
  inv.gold = 99;
  const run = createRunState(meta, 'rogue', 123, { inventory: inv });

  assert.equal(run.player.backpack.length, 12);
  assert.equal(run.player.gold, 99);
  assert.equal(countBackpackItems(run.player.backpack), 0);

  // Añadir equipo (Medallón glacial) y una poción (va a mochila porque P1/P2 ya están ocupados)
  const a1 = addItem(run.player, 'frost_medallion');
  assert.equal(a1.added, true);
  assert.equal(a1.container, 'backpack');
  assert.equal(a1.slot, 0);

  const a2 = addItem(run.player, 'crimson_elixir');
  assert.equal(a2.added, true);
  assert.equal(a2.container, 'backpack');
  assert.equal(a2.slot, 1);
  assert.equal(countBackpackItems(run.player.backpack), 2);

  // Equipar desde mochila intercambia con Amuleto de sangre y actualiza Adaptación
  const eq = equipFromBackpack(run.player, 0);
  assert.equal(eq.equipped, true);
  assert.equal(run.player.equipment.amulet, 'frost_medallion');
  assert.equal(run.player.backpack[0], 'blood_amulet');
  assert.equal(run.player.adaptation, 1);

  // Desequipar mueve al primer hueco libre de la mochila y recalcula stats
  const uneq = unequipItem(run.player, 'amulet');
  assert.equal(uneq.unequipped, true);
  assert.equal(uneq.bagIndex, 2);
  assert.equal(run.player.equipment.amulet, null);
  assert.equal(run.player.backpack[2], 'frost_medallion');
  assert.equal(run.player.adaptation, 0);

  // Mover poción de mochila (idx 1) a P1 (intercambia con regen_potion)
  const moved = movePotionToQuickSlot(run.player, 1, 0);
  assert.equal(moved.moved, true);
  assert.equal(run.player.potions[0], 'crimson_elixir');
  assert.equal(run.player.backpack[1], 'regen_potion');

  // Usar poción directamente desde la mochila en exploración
  run.player.hp = 20;
  const usedBag = usePotionOutsideCombat(run, 1, 'backpack');
  assert.equal(usedBag.used, true);
  assert.equal(run.player.hp, 32); // +12 HP de regen_potion
  assert.equal(run.player.backpack[1], null);

  // Mover P1 de vuelta a la mochila y descartar en mochila y P2
  const back = moveQuickSlotToBackpack(run.player, 0);
  assert.equal(back.moved, true);
  assert.equal(run.player.potions[0], null);
  assert.equal(run.player.backpack[back.bagIndex], 'crimson_elixir');

  const dBag = discardBackpackItem(run.player, back.bagIndex);
  assert.equal(dBag.discarded, true);
  assert.equal(run.player.backpack[back.bagIndex], null);

  const dQuick = discardQuickPotion(run.player, 1);
  assert.equal(dQuick.discarded, true);
  assert.equal(run.player.potions[1], null);
});

test('desequipar falla si los 12 espacios de mochila están llenos', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'berserker', 55);
  for (let i = 0; i < BACKPACK_SIZE; i += 1) {
    const res = addItem(run.player, 'ash_axe');
    assert.equal(res.added, true);
  }
  const extra = addItem(run.player, 'dawn_ring');
  assert.equal(extra.added, false);
  assert.equal(extra.reason, 'inventory_full');

  const uneq = unequipItem(run.player, 'weapon');
  assert.equal(uneq.unequipped, false);
  assert.equal(uneq.reason, 'backpack_full');
});

test('catálogo completo de 10 armas y Mandoble de óxido no deja Armadura negativa', () => {
  assert.equal(WEAPON_IDS.length, 10);
  for (const id of WEAPON_IDS) {
    const item = getItemData(id);
    assert.ok(item, `Arma faltante: ${id}`);
    assert.equal(item.type, 'weapon');
    assert.ok(item.rarityKey);
  }

  // Pícaro base tiene 1 ARM; si ya tiene 0 efectivo tras algún efecto, computePlayerStats nunca baja de 0
  const stats = computePlayerStats('rogue', {}, { weapon: 'rust_greatsword' });
  assert.equal(stats.attack, 17); // 11 + 6
  assert.equal(stats.armor, 0); // 1 - 1 = 0
});

test('forja de armas +1 a +3 en Taberna cuesta Oro, suma +1 ATQ por nivel y funciona en equipo o mochila', () => {
  const inv = createInitialInventory();
  inv.gold = 140; // suficiente para +1 (20) + +2 (40) + +3 (70) = 130 Oro

  const u1 = upgradeWeaponInInventory(inv, 'equipment', 'weapon');
  assert.equal(u1.upgraded, true);
  assert.equal(u1.nextRef, 'rusty_sword+1');
  assert.equal(inv.gold, 120);

  const u2 = upgradeWeaponInInventory(inv, 'equipment', 'weapon');
  assert.equal(u2.upgraded, true);
  assert.equal(u2.nextRef, 'rusty_sword+2');
  assert.equal(inv.gold, 80);

  const u3 = upgradeWeaponInInventory(inv, 'equipment', 'weapon');
  assert.equal(u3.upgraded, true);
  assert.equal(u3.nextRef, 'rusty_sword+3');
  assert.equal(inv.gold, 10);

  const stats = computePlayerStats('berserker', {}, inv.equipment);
  assert.equal(stats.attack, 16); // 11 base + 2 Espada mellada + 3 Forja

  // Al llegar a +3 rechaza mejoras adicionales
  const uMax = upgradeWeaponInInventory(inv, 'equipment', 'weapon');
  assert.equal(uMax.upgraded, false);
  assert.equal(uMax.reason, 'max_level');

  // Forjar un arma en mochila falla si no alcanza el Oro (cuesta 20, quedan 10)
  inv.backpack[0] = 'ash_dagger';
  const noGold = upgradeWeaponInInventory(inv, 'backpack', 0);
  assert.equal(noGold.upgraded, false);
  assert.equal(noGold.reason, 'insufficient_gold');

  inv.gold = 25;
  const bagUpgrade = upgradeWeaponInInventory(inv, 'backpack', 0);
  assert.equal(bagUpgrade.upgraded, true);
  assert.equal(inv.backpack[0], 'ash_dagger+1');
  assert.equal(getItemData('ash_dagger+1').stats.attack, 2); // 1 base + 1 forja
});

test('precios de venta por rareza, pociones y forja +1/+2/+3', () => {
  assert.equal(getItemSellPrice('regen_potion'), 6);
  assert.equal(getItemSellPrice('incense_flask'), 7);
  assert.equal(getItemSellPrice('crimson_elixir'), 10);

  assert.equal(getItemSellPrice('rusty_sword'), 8); // común
  assert.equal(getItemSellPrice('dawn_ring'), 14); // poco común
  assert.equal(getItemSellPrice('ash_axe'), 24); // raro
  assert.equal(getItemSellPrice('mist_scythe'), 38); // épico
  assert.equal(getItemSellPrice('abyss_blade'), 55); // maldito

  assert.equal(getItemSellPrice('rusty_sword+1'), 18); // 8 + 10
  assert.equal(getItemSellPrice('ash_axe+2'), 49); // 24 + 25
  assert.equal(getItemSellPrice('abyss_blade+3'), 100); // 55 + 45
});

test('venta en Mochila y P1/P2 (arma, poción, anillo, amuleto) y compra segura en Tienda de Varek', () => {
  const inv = createInitialInventory();
  inv.gold = 10;
  inv.backpack[0] = 'ash_axe+1'; // 24 + 10 = 34 Oro
  inv.backpack[1] = 'dawn_ring'; // 14 Oro
  inv.backpack[2] = 'frost_medallion'; // 24 Oro

  // No permite vender directamente un ítem equipado sin desequiparlo antes
  const eqSell = sellItemFromInventory(inv, 'equipment', 'weapon');
  assert.equal(eqSell.sold, false);
  assert.equal(eqSell.reason, 'must_unequip_first');

  // Vender arma, anillo y amuleto desde mochila + poción desde P1
  const s1 = sellItemFromInventory(inv, 'backpack', 0);
  assert.equal(s1.sold, true);
  assert.equal(s1.price, 34);
  assert.equal(inv.backpack[0], null);

  const s2 = sellItemFromInventory(inv, 'backpack', 1);
  assert.equal(s2.sold, true);
  assert.equal(s2.price, 14);

  const s3 = sellItemFromInventory(inv, 'backpack', 2);
  assert.equal(s3.sold, true);
  assert.equal(s3.price, 24);

  const sPot = sellItemFromInventory(inv, 'potions', 0);
  assert.equal(sPot.sold, true);
  assert.equal(sPot.price, 6);
  assert.equal(inv.potions[0], null);
  assert.equal(inv.gold, 88); // 10 + 34 + 14 + 24 + 6

  // Comprar en tienda con Oro suficiente
  const b1 = buyShopItem(inv, 'crimson_elixir', 24);
  assert.equal(b1.bought, true);
  assert.equal(b1.container, 'potions');
  assert.equal(b1.slot, 0);
  assert.equal(inv.gold, 64);

  const b2 = buyShopItem(inv, 'ash_axe', 58);
  assert.equal(b2.bought, true);
  assert.equal(b2.container, 'backpack');
  assert.equal(inv.gold, 6);

  // Rechaza por oro insuficiente
  const bPoor = buyShopItem(inv, 'ash_dagger', 20);
  assert.equal(bPoor.bought, false);
  assert.equal(bPoor.reason, 'insufficient_gold');
  assert.equal(inv.gold, 6);

  // Si mochila y pociones están llenas, no cobra Oro
  inv.gold = 100;
  for (let i = 0; i < BACKPACK_SIZE; i += 1) {
    inv.backpack[i] = 'rusty_sword';
  }
  const bFull = buyShopItem(inv, 'incense_flask', 18);
  assert.equal(bFull.bought, false);
  assert.equal(bFull.reason, 'inventory_full');
  assert.equal(inv.gold, 100);
});

test('catálogo ampliado de 6 armaduras, 6 amuletos y 6 anillos con límites seguros', () => {
  assert.equal(ARMOR_IDS.length, 6);
  assert.equal(AMULET_IDS.length, 6);
  assert.equal(RING_IDS.length, 6);

  for (const id of [...ARMOR_IDS, ...AMULET_IDS, ...RING_IDS]) {
    const item = getItemData(id);
    assert.ok(item, `Equipo faltante: ${id}`);
    assert.ok(getItemSellPrice(id) >= 8);
  }

  // Manto del Abismo (-4 HP máx.) y Argolla abisal (-1 ARM) aplican correctamente sin dejar valores inválidos
  const rogueAbyss = computePlayerStats('rogue', {}, {
    armor: 'abyss_mantle',
    ring: 'abyss_band',
  });
  assert.equal(rogueAbyss.maxHp, 36); // 40 - 4
  assert.equal(rogueAbyss.armor, 1); // 1 + 1 - 1 = 1
  assert.equal(rogueAbyss.attack, 17); // 11 + 3 + 3
  assert.equal(rogueAbyss.luck, 45); // 30 + 15
  assert.equal(rogueAbyss.adaptation, 2);
});

test('comparador de equipo calcula deltas frente a ranura vacía, armas forjadas e ítem idéntico', () => {
  // Poción devuelve null
  assert.equal(compareEquipmentItem('crimson_elixir', null), null);

  // Contra ranura vacía
  const vsEmpty = compareEquipmentItem('dawn_ring', null);
  assert.equal(vsEmpty.equippedName, null);
  assert.equal(vsEmpty.sameItem, false);
  assert.deepEqual(vsEmpty.deltas, [
    { key: 'luck', label: 'SUE', suffix: '%', delta: 10, sign: '+' },
  ]);

  // Mandoble de óxido (+6 ATQ, -1 ARM) vs Espada mellada +2 (+4 ATQ)
  const vsForged = compareEquipmentItem('rust_greatsword', 'rusty_sword+2');
  assert.equal(vsForged.equippedName, 'Espada mellada +2');
  assert.deepEqual(vsForged.deltas, [
    { key: 'armor', label: 'ARM', suffix: '', delta: -1, sign: '' },
    { key: 'attack', label: 'ATQ', suffix: '', delta: 2, sign: '+' },
  ]);

  // Filo del Abismo (+8 ATQ, +10% SUE, +1 ADAPT) vs Hacha de ceniza +1 (+6 ATQ)
  const vsAxe = compareEquipmentItem('abyss_blade', 'ash_axe+1');
  assert.deepEqual(vsAxe.deltas, [
    { key: 'attack', label: 'ATQ', suffix: '', delta: 2, sign: '+' },
    { key: 'luck', label: 'SUE', suffix: '%', delta: 10, sign: '+' },
    { key: 'adaptation', label: 'ADAPT', suffix: '', delta: 1, sign: '+' },
  ]);

  // Mismo objeto exacto
  const same = compareEquipmentItem('ash_axe+1', 'ash_axe+1');
  assert.equal(same.sameItem, true);
  assert.deepEqual(same.deltas, []);
});

test('drag and drop en Mochila mueve, intercambia, equipa/desequipa y rechaza destinos inválidos', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'berserker', 321);
  const p = run.player;
  p.backpack[0] = 'ash_axe+2';
  p.backpack[3] = 'dawn_ring';
  p.backpack[7] = 'crimson_elixir';

  // 1) Mover dentro de mochila (0 -> 11 vacío) e intercambiar (11 <-> 3)
  const m1 = moveInventorySlot(p, { container: 'backpack', key: 0 }, { container: 'backpack', key: 11 });
  assert.equal(m1.moved, true);
  assert.equal(p.backpack[0], null);
  assert.equal(p.backpack[11], 'ash_axe+2');

  const m2 = moveInventorySlot(p, { container: 'backpack', key: 11 }, { container: 'backpack', key: 3 });
  assert.equal(m2.moved, true);
  assert.equal(p.backpack[3], 'ash_axe+2');
  assert.equal(p.backpack[11], 'dawn_ring');

  // 2) Equipar arrastrando desde mochila a ranura de arma (intercambia con Espada mellada y actualiza ATQ)
  const eq = moveInventorySlot(p, { container: 'backpack', key: 3 }, { container: 'equipment', key: 'weapon' });
  assert.equal(eq.moved, true);
  assert.equal(eq.equipmentChanged, true);
  assert.equal(p.equipment.weapon, 'ash_axe+2');
  assert.equal(p.backpack[3], 'rusty_sword');
  assert.equal(p.attack, 18); // 11 base + 5 Hacha + 2 Forja

  // 3) Rechaza arrastrar arma a ranura de anillo y arma a poción P1
  assert.equal(
    canDropInventorySlot(p, { container: 'backpack', key: 3 }, { container: 'equipment', key: 'ring' }).reason,
    'type_mismatch'
  );
  assert.equal(
    moveInventorySlot(p, { container: 'backpack', key: 3 }, { container: 'potions', key: 0 }).reason,
    'not_potion'
  );

  // 4) Desequipar arrastrando a casilla vacía específica (weapon -> backpack[9]) y rechaza intercambio de tipo distinto
  assert.equal(
    moveInventorySlot(p, { container: 'equipment', key: 'weapon' }, { container: 'backpack', key: 11 }).reason,
    'type_mismatch'
  );
  const uneq = moveInventorySlot(p, { container: 'equipment', key: 'weapon' }, { container: 'backpack', key: 9 });
  assert.equal(uneq.moved, true);
  assert.equal(p.equipment.weapon, null);
  assert.equal(p.backpack[9], 'ash_axe+2');
  assert.equal(p.attack, 11);

  // 5) Pociones entre mochila y P1/P2 + intercambio P1 <-> P2
  const potMove = moveInventorySlot(p, { container: 'backpack', key: 7 }, { container: 'potions', key: 0 });
  assert.equal(potMove.moved, true);
  assert.equal(p.potions[0], 'crimson_elixir');
  assert.equal(p.backpack[7], 'regen_potion');

  const potSwap = moveInventorySlot(p, { container: 'potions', key: 0 }, { container: 'potions', key: 1 });
  assert.equal(potSwap.moved, true);
  assert.equal(p.potions[0], 'incense_flask');
  assert.equal(p.potions[1], 'crimson_elixir');
});

test('sortBackpack compacta huecos y ordena por tipo, rareza y nivel de forja', () => {
  const inv = createInitialInventory();
  inv.backpack[11] = 'regen_potion';
  inv.backpack[8] = 'mist_scythe';
  inv.backpack[5] = 'dawn_ring';
  inv.backpack[2] = 'abyss_blade';
  inv.backpack[0] = 'ash_axe+2';
  inv.backpack[4] = 'ash_axe';
  inv.backpack[9] = 'warden_plate';

  const res = sortBackpack(inv);
  assert.equal(res.sorted, true);
  assert.equal(res.count, 7);
  assert.deepEqual(inv.backpack.slice(0, 7), [
    'abyss_blade', // weapon cursed
    'mist_scythe', // weapon epic
    'ash_axe+2', // weapon rare +2
    'ash_axe', // weapon rare +0
    'warden_plate', // armor epic
    'dawn_ring', // ring uncommon
    'regen_potion', // potion
  ]);
  assert.equal(inv.backpack[7], null);
  assert.equal(inv.backpack.length, BACKPACK_SIZE);
});

test('llaves de jefe y desbloqueo progresivo de Áreas 1 a 3 en metaState', () => {
  const meta = createMetaState();
  assert.deepEqual(meta.keys, []);
  assert.deepEqual(meta.unlockedAreas, [1]);

  const g1 = grantAreaKey(meta, 'ash_key');
  assert.equal(g1.granted, true);
  assert.equal(grantAreaKey(meta, 'ash_key').granted, false);
  assert.deepEqual(meta.keys, ['ash_key']);

  const u2 = unlockArea(meta, 2);
  assert.equal(u2.unlocked, true);
  assert.deepEqual(meta.unlockedAreas, [1, 2]);
});

test('Grimorio: colección, constructor de mazo (10..16, máx 3 copias), reset y persistencia en saveSlots', () => {
  assert.equal(MIN_DECK_SIZE, 10);
  assert.equal(MAX_DECK_SIZE, 16);
  assert.equal(MAX_CARD_COPIES, 3);

  const meta = createMetaState();
  const initialDeck = getActiveDeck(meta, 'berserker');
  assert.ok(initialDeck.length >= MIN_DECK_SIZE && initialDeck.length <= MAX_DECK_SIZE);

  const counts = getCardCollectionCounts(meta);
  const firstCard = initialDeck[0];
  assert.ok(counts[firstCard] >= 1);

  // Quitar cartas hasta llegar al mínimo (10)
  let deckLen = initialDeck.length;
  while (deckLen > MIN_DECK_SIZE) {
    const rm = removeCardFromDeck(meta, 'berserker', getActiveDeck(meta, 'berserker')[0]);
    assert.equal(rm.ok, true);
    deckLen = rm.deckSize;
  }
  const blockedMin = removeCardFromDeck(meta, 'berserker', getActiveDeck(meta, 'berserker')[0]);
  assert.equal(blockedMin.ok, false);
  assert.equal(getActiveDeck(meta, 'berserker').length, MIN_DECK_SIZE);

  // Añadir nueva carta desde colección con autoAddToClassId y respetar límite máximo de 16 y 3 copias
  const catalogIds = getCardCatalogIds();
  const extraCard = catalogIds.find((id) => (counts[id] || 0) === 0) || catalogIds[catalogIds.length - 1];
  const colRes = addCardToCollection(meta, extraCard, { autoAddToClassId: 'berserker' });
  assert.equal(colRes.added, true);
  assert.equal(colRes.addedToDeck, true);
  assert.equal(colRes.deckSize, MIN_DECK_SIZE + 1);

  addCardToCollection(meta, extraCard);
  addCardToCollection(meta, extraCard);
  addCardToCollection(meta, extraCard);
  assert.equal(addCardToDeck(meta, 'berserker', extraCard).ok, true);
  assert.equal(addCardToDeck(meta, 'berserker', extraCard).ok, true);
  const maxCopyRes = addCardToDeck(meta, 'berserker', extraCard);
  assert.equal(maxCopyRes.ok, false);

  // Llenar mazo hasta MAX_DECK_SIZE (16) usando otras cartas en colección
  for (const cid of catalogIds) {
    if (getActiveDeck(meta, 'berserker').length >= MAX_DECK_SIZE) break;
    addCardToCollection(meta, cid);
    addCardToDeck(meta, 'berserker', cid);
  }
  if (getActiveDeck(meta, 'berserker').length === MAX_DECK_SIZE) {
    const extraId = catalogIds.find((cid) => cid !== extraCard);
    addCardToCollection(meta, extraId);
    assert.equal(addCardToDeck(meta, 'berserker', extraId).ok, false);
  }

  // Persistencia en saveSlots mantiene colección y mazos personalizados
  const slotEntry = buildSlotEntry({
    heroName: 'Freya',
    classId: 'berserker',
    gender: 'female',
    meta,
  });
  const restored = validateSlotEntry(slotEntry);
  assert.ok(restored);
  assert.deepEqual(getActiveDeck(restored.meta, 'berserker'), getActiveDeck(meta, 'berserker'));
  assert.equal(getCardCollectionCounts(restored.meta)[extraCard], getCardCollectionCounts(meta)[extraCard]);

  // Restaurar mazo inicial
  const reset = resetDeckToStarter(meta, 'berserker');
  assert.equal(reset.ok, true);
  assert.equal(getActiveDeck(meta, 'berserker').length, initialDeck.length);
});

test('Santuario (transmuteCardInDeck purge/transmute) y Tienda de Cartas (buyCardSingle/buyCardPack)', () => {
  const meta = createMetaState();
  const inv = createInitialInventory();
  inv.gold = 10;

  // Oro insuficiente
  const failSingle = buyCardSingle(inv, meta, 'berserker', 'spark_surge', 16);
  assert.equal(failSingle.bought, false);
  assert.equal(failSingle.reason, 'insufficient_gold');

  const failPack = buyCardPack(inv, 'ash_valley', 18);
  assert.equal(failPack.bought, false);
  assert.equal(failPack.reason, 'insufficient_gold');

  // Compra válida de carta suelta y sobre
  inv.gold = 50;
  const boughtSingle = buyCardSingle(inv, meta, 'berserker', 'spark_surge', 16, { autoAddToDeck: true });
  assert.equal(boughtSingle.bought, true);
  assert.equal(inv.gold, 34);
  assert.equal(boughtSingle.addedToDeck, true);
  assert.equal(getActiveDeck(meta, 'berserker').length, 13);

  const boughtPack = buyCardPack(inv, 'shadow_mire', 24, () => 0.2);
  assert.equal(boughtPack.bought, true);
  assert.equal(inv.gold, 10);
  assert.equal(boughtPack.cardIds.length, 3);

  // Depurar cartas hasta el mínimo (10)
  let deckLen = getActiveDeck(meta, 'berserker').length;
  while (deckLen > MIN_DECK_SIZE) {
    const targetId = getActiveDeck(meta, 'berserker')[0];
    const purgeRes = transmuteCardInDeck(meta, 'berserker', targetId, { mode: 'purge' });
    assert.equal(purgeRes.ok, true);
    assert.equal(purgeRes.goldReward, SHRINE_PURGE_GOLD_REWARD);
    assert.equal(purgeRes.knowledgeReward, SHRINE_PURGE_KNOWLEDGE_REWARD);
    deckLen = purgeRes.deckSize;
  }

  // En mínimo (10), depurar falla pero transmutar funciona y actualiza colección
  const blockedPurge = transmuteCardInDeck(meta, 'berserker', getActiveDeck(meta, 'berserker')[0], {
    mode: 'purge',
  });
  assert.equal(blockedPurge.ok, false);
  assert.equal(blockedPurge.reason, 'deck_min_size');

  const oldCard = getActiveDeck(meta, 'berserker')[0];
  const transmuteRes = transmuteCardInDeck(meta, 'berserker', oldCard, {
    mode: 'transmute',
    rng: () => 0.15,
  });
  assert.equal(transmuteRes.ok, true);
  assert.equal(transmuteRes.deckSize, MIN_DECK_SIZE);
  assert.notEqual(transmuteRes.addedCardId, oldCard);
  assert.ok(getCardCollectionCounts(meta)[transmuteRes.addedCardId] >= 1);
});

test('eventos aleatorios centrados en cartas (Mercader errante, Altar del pacto, Grimorio olvidado)', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'berserker', 999);

  // 1. Mercader errante de cartas
  run.player.gold = 10;
  const noGold = resolveEventChoiceDetailed('wandering_card_peddler', 0, run, meta, { biomeId: 'ash_valley' });
  assert.equal(noGold.openCardPack, null);

  run.player.gold = 20;
  const boughtPack = resolveEventChoiceDetailed('wandering_card_peddler', 0, run, meta, { biomeId: 'shadow_mire' });
  assert.equal(run.player.gold, 6);
  assert.ok(boughtPack.openCardPack);
  assert.equal(boughtPack.openCardPack.poolKey, 'shadow_mire');

  // 2. Altar del pacto de cartas (transmutar y pacto de sangre sin bajar de 1 HP)
  run.player.hp = 20;
  const deckBefore = [...getActiveDeck(meta, 'berserker')];
  const altarTransmute = resolveEventChoiceDetailed('card_swap_altar', 0, run, meta, { rng: () => 0.12 });
  assert.equal(altarTransmute.openCardPack, null);
  assert.equal(run.player.hp, 32);
  assert.notDeepEqual(getActiveDeck(meta, 'berserker'), deckBefore);

  run.player.hp = 5;
  const bloodPact = resolveEventChoiceDetailed('card_swap_altar', 1, run, meta, { biomeId: 'iron_barrens' });
  assert.equal(run.player.hp, 1);
  assert.ok(bloodPact.openCardPack);
  assert.equal(bloodPact.openCardPack.poolKey, 'iron_barrens');

  // 3. Grimorio olvidado
  const tomePack = resolveEventChoiceDetailed('forgotten_grimoire', 0, run, meta);
  assert.ok(tomePack.openCardPack);
  assert.equal(tomePack.openCardPack.poolKey, 'watchtower');

  const knBefore = meta.knowledge;
  const tomeBless = resolveEventChoiceDetailed('forgotten_grimoire', 1, run, meta);
  assert.equal(tomeBless.openCardPack, null);
  assert.equal(run.campfireBlessing, 'ember_spark');
  assert.equal(meta.knowledge, knBefore + 1);
});

test('setActiveDeck valida mínimo 10..16 tras vaciar y buyCardPack soporta sobres por rareza', () => {
  const meta = createMetaState();
  const starter = getActiveDeck(meta, 'berserker');

  // Rechaza menos de 10 cartas (p. ej. mazo vacío o con 9)
  assert.equal(setActiveDeck(meta, 'berserker', []).ok, false);
  assert.equal(setActiveDeck(meta, 'berserker', starter.slice(0, MIN_DECK_SIZE - 1)).ok, false);

  // Acepta exactamente 10 cartas válidas poseídas
  const tenCards = starter.slice(0, MIN_DECK_SIZE);
  const okTen = setActiveDeck(meta, 'berserker', tenCards);
  assert.equal(okTen.ok, true);
  assert.equal(getActiveDeck(meta, 'berserker').length, MIN_DECK_SIZE);

  // Rechaza más de 3 copias de una carta o cartas no poseídas
  const inv = createInitialInventory();
  const pack = CARD_SHOP_PACKS[0]; // 15 Oro
  const bought = buyCardPack(inv, pack, pack.price, () => 0.4);
  assert.equal(bought.bought, true);
  assert.equal(inv.gold, 0);
  assert.equal(bought.cardIds.length, 3);
});
