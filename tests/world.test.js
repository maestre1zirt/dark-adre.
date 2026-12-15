import test from 'node:test';
import assert from 'node:assert/strict';
import { getBiomeAt, WORLD_BIOME_ORDER } from '../src/data/areas.js';
import {
  GRID_SIZE,
  WAYSTONE_TRAVEL_COST,
  WORLD_LAYOUT_VERSION,
  activateWatchtower,
  createWorld,
  getExploredPercent,
  getNearestBossObjective,
  getUnlockedWaystones,
  getWaystoneList,
  inspectMinimapTile,
  isWalkable,
  markShrineUsed,
  maybeTriggerFogAmbush,
  movePlayer,
  populateWorldEncounters,
  restoreWorldMap,
  serializeWorldMap,
  teleportPlayer,
  unlockWaystone,
} from '../src/engine/world.js';

test('mundo abierto continuo 64x64 con Taberna central (32,32), 4 biomas y 3 guaridas de Jefes', () => {
  const w1 = createWorld(101);
  const w2 = createWorld(202);
  assert.equal(w1.width, GRID_SIZE);
  assert.equal(w1.height, 64);
  assert.equal(WAYSTONE_TRAVEL_COST, 0);
  assert.notDeepEqual(w1.tiles, w2.tiles);

  assert.deepEqual(w1.tavernPos, { x: 32, y: 32 });
  assert.equal(w1.tiles[w1.tavernPos.y][w1.tavernPos.x], 'tavern');
  assert.equal(w1.tiles[w1.ruinsPos.y][w1.ruinsPos.x], 'ruins');
  assert.equal(isWalkable(w1, w1.spawnPos.x, w1.spawnPos.y), true);

  assert.equal(w1.bossLairs.length, 3);
  for (const lair of w1.bossLairs) {
    assert.equal(w1.tiles[lair.y][lair.x], 'ruins');
    assert.equal(w1.enemies[`${lair.x},${lair.y}`], lair.bossId);
  }

  // Verificar los 4 biomas en distintas zonas del mapa 64x64
  const seenBiomes = new Set([
    getBiomeAt(32, 32, 64, 64).id,
    getBiomeAt(8, 8, 64, 64).id,
    getBiomeAt(55, 8, 64, 64).id,
    getBiomeAt(8, 55, 64, 64).id,
    getBiomeAt(55, 55, 64, 64).id,
  ]);
  for (const bid of WORLD_BIOME_ORDER) {
    assert.ok(seenBiomes.has(bid), `Falta bioma ${bid}`);
  }

  // Emboscadas por niebla corrupta eliminadas en Mundo Abierto
  assert.equal(maybeTriggerFogAmbush(), null);

  // Entrar caminando a la Taberna desde el spawn adyacente
  const enter = movePlayer(w1, w1.tavernPos.x, w1.tavernPos.y, 4);
  assert.equal(enter.moved, true);
  assert.equal(enter.enteredTavern, true);
});

test('populateWorldEncounters conserva terreno y niebla desbloqueada pero cambia enemigos/cofres/eventos', () => {
  const w = createWorld(333, 100);
  const tilesSnapshot = JSON.stringify(w.tiles);
  // Revelar una casilla extra manualmente
  w.fog[20][20] = 1;
  const firstEnemies = JSON.stringify(w.enemies);
  const firstEvents = JSON.stringify(w.events);

  populateWorldEncounters(w, 9999);
  assert.equal(JSON.stringify(w.tiles), tilesSnapshot);
  assert.equal(w.fog[20][20], 1);
  assert.notEqual(JSON.stringify(w.enemies), firstEnemies);
  assert.notEqual(JSON.stringify(w.events), firstEvents);
});

test('serializeWorldMap y restoreWorldMap preservan mapa desbloqueado', () => {
  const w = createWorld(444);
  const saved = serializeWorldMap(w);
  assert.ok(saved);
  assert.ok(getExploredPercent(saved) > 0);

  const restored = restoreWorldMap(saved);
  assert.ok(restored);
  assert.deepEqual(restored.tiles, w.tiles);
  assert.deepEqual(restored.tavernPos, w.tavernPos);
  assert.equal(getExploredPercent(restored), getExploredPercent(w));
});

test('createWorld genera terreno despejado y exactamente 1 Atalaya, 1 Piedra, 1 Santuario y 1 Hoguera por región', () => {
  const w = createWorld(555);
  assert.equal(w.worldVersion, WORLD_LAYOUT_VERSION);

  let interiorTotal = 0;
  let interiorWalkable = 0;
  const perBiome = Object.fromEntries(
    WORLD_BIOME_ORDER.map((id) => [id, { watchtower: 0, waystone: 0, purify_shrine: 0, campfire: 0 }])
  );

  for (let y = 0; y < w.height; y += 1) {
    for (let x = 0; x < w.width; x += 1) {
      const t = w.tiles[y][x];
      if (x >= 2 && y >= 2 && x <= w.width - 3 && y <= w.height - 3) {
        interiorTotal += 1;
        if (isWalkable(w, x, y)) interiorWalkable += 1;
      }
      if (t === 'watchtower' || t === 'waystone' || t === 'purify_shrine' || t === 'campfire') {
        assert.equal(isWalkable(w, x, y), true);
        const bid = getBiomeAt(x, y, w.width, w.height).id;
        perBiome[bid][t] += 1;
      }
    }
  }

  assert.ok(interiorWalkable / interiorTotal >= 0.72, `Ratio caminable insuficiente: ${interiorWalkable}/${interiorTotal}`);
  for (const bid of WORLD_BIOME_ORDER) {
    assert.deepEqual(perBiome[bid], { watchtower: 1, waystone: 1, purify_shrine: 1, campfire: 1 }, `Falló bioma ${bid}`);
  }

  assert.equal(getWaystoneList(w).length, 4);
  assert.equal(getUnlockedWaystones(w).length, 0);
});

test('Atalaya desbloquea y revela por completo su región sin revelar otras; Piedra y Santuario persisten bien', () => {
  const w = createWorld(666);
  const beforePct = getExploredPercent(w);

  let towerPos = null;
  let shrinePos = null;
  for (let y = 0; y < w.height; y += 1) {
    for (let x = 0; x < w.width; x += 1) {
      if (w.tiles[y][x] === 'watchtower' && getBiomeAt(x, y, w.width, w.height).id === 'shadow_mire') {
        towerPos = { x, y };
      }
      if (w.tiles[y][x] === 'purify_shrine' && !shrinePos) shrinePos = { x, y };
    }
  }
  assert.ok(towerPos);
  const stones = getWaystoneList(w);

  // Activar Atalaya de Ciénaga Sombría revela 100% de ese cuadrante
  const towerRes = activateWatchtower(w, towerPos.x, towerPos.y);
  assert.equal(towerRes.biomeId, 'shadow_mire');
  assert.equal(towerRes.newlyUnlocked, true);
  assert.equal(towerRes.unlockedRegionCount, 1);
  assert.equal(w.unlockedRegions.shadow_mire, true);
  assert.ok(towerRes.exploredPct >= beforePct + 15);
  assert.ok(towerRes.unopenedChests >= 1);

  for (let y = 0; y < w.height; y += 1) {
    for (let x = 0; x < w.width; x += 1) {
      if (getBiomeAt(x, y, w.width, w.height).id === 'shadow_mire') {
        assert.ok(w.fog[y][x] >= 1, `Casilla (${x},${y}) de shadow_mire quedó oculta`);
      }
    }
  }
  // Verificar que unlockedRegions sobrevive serialize/restore
  const saved = serializeWorldMap(w);
  assert.equal(saved.unlockedRegions.shadow_mire, true);
  const restored = restoreWorldMap(saved);
  assert.equal(restored.unlockedRegions.shadow_mire, true);

  // Desbloquear Piedra de Senda y teletransportar
  const ws = unlockWaystone(w, stones[0].x, stones[0].y);
  assert.equal(ws.newlyUnlocked, true);
  assert.equal(getUnlockedWaystones(w).length, 1);
  teleportPlayer(w, stones[0], 4);
  assert.deepEqual(w.playerPos, { x: stones[0].x, y: stones[0].y });

  // Marcar santuario usado y repoblar encuentros
  markShrineUsed(w, shrinePos.x, shrinePos.y);
  assert.equal(w.usedShrines[`${shrinePos.x},${shrinePos.y}`], true);

  populateWorldEncounters(w, 7777);
  assert.deepEqual(w.usedShrines, {});
  assert.equal(getUnlockedWaystones(w).length, 1);
});

test('restoreWorldMap migra mapas previos sin monumentos conservando niebla explorada', () => {
  const w = createWorld(888);
  const legacySaved = serializeWorldMap(w);
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const t = legacySaved.tiles[y][x];
      if (t === 'watchtower' || t === 'waystone' || t === 'purify_shrine' || t === 'campfire') {
        legacySaved.tiles[y][x] = 'road';
      }
    }
  }
  delete legacySaved.unlockedWaystones;
  delete legacySaved.unlockedRegions;
  legacySaved.fog[22][22] = 1;

  const migrated = restoreWorldMap(legacySaved);
  assert.ok(migrated);
  assert.equal(migrated.fog[22][22], 1);
  assert.equal(getWaystoneList(migrated).length, 4);
});

test('brújula de jefes detecta objetivo más cercano e inspectMinimapTile funciona sin portones', () => {
  const w = createWorld(111, 222);

  const countTile = (world, t) =>
    world.tiles.reduce((acc, row) => acc + row.filter((c) => c === t).length, 0);

  assert.equal(countTile(w, 'area_gate'), 0);

  const nearest1 = getNearestBossObjective(w, []);
  assert.ok(nearest1 && nearest1.bossId);
  assert.ok(nearest1.dist > 0);
  assert.equal(nearest1.allCleared, false);

  const allBosses = w.bossLairs.map((l) => l.bossId);
  const clearedObj = getNearestBossObjective(w, allBosses);
  assert.ok(clearedObj);
  assert.equal(clearedObj.allCleared, true);

  // inspectMinimapTile identifica Taberna, Santuario de Bendición y devuelve null en niebla 0
  const tavInfo = inspectMinimapTile(w, w.tavernPos.x, w.tavernPos.y, {});
  assert.equal(tavInfo.title, 'TABERNA');
  w.fog[0][0] = 0;
  delete w.chests['0,0'];
  assert.equal(inspectMinimapTile(w, 0, 0, {}), null);
});
