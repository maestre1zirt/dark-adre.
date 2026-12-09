import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_SIZE,
  activateWatchtower,
  createWorld,
  getExploredPercent,
  getUnlockedWaystones,
  getWaystoneList,
  inspectMinimapTile,
  isWalkable,
  markShrineUsed,
  movePlayer,
  populateWorldEncounters,
  restoreWorldMap,
  serializeWorldMap,
  teleportPlayer,
  unlockWaystone,
} from '../src/engine/world.js';

test('mundo aleatorio 24x24 con Taberna física, spawn adyacente y Ruinas lejanas', () => {
  const w1 = createWorld(101);
  const w2 = createWorld(202);
  assert.equal(w1.width, GRID_SIZE);
  assert.equal(w1.height, 24);
  assert.notDeepEqual(w1.tiles, w2.tiles);

  assert.equal(w1.tiles[w1.tavernPos.y][w1.tavernPos.x], 'tavern');
  assert.equal(w1.tiles[w1.ruinsPos.y][w1.ruinsPos.x], 'ruins');
  assert.equal(w1.enemies[`${w1.ruinsPos.x},${w1.ruinsPos.y}`], 'ruins_guardian');
  assert.equal(isWalkable(w1, w1.spawnPos.x, w1.spawnPos.y), true);

  // Entrar caminando a la Taberna desde el spawn adyacente
  const enter = movePlayer(w1, w1.tavernPos.x, w1.tavernPos.y, 2.8);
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

test('createWorld incluye 2 Atalayas, 2 Piedras de Senda y 2 Obeliscos Purificadores caminables', () => {
  const w = createWorld(555);
  let watchtowers = 0;
  let waystones = 0;
  let shrines = 0;

  for (let y = 0; y < w.height; y += 1) {
    for (let x = 0; x < w.width; x += 1) {
      const t = w.tiles[y][x];
      if (t === 'watchtower') {
        watchtowers += 1;
        assert.equal(isWalkable(w, x, y), true);
      } else if (t === 'waystone') {
        waystones += 1;
        assert.equal(isWalkable(w, x, y), true);
      } else if (t === 'purify_shrine') {
        shrines += 1;
        assert.equal(isWalkable(w, x, y), true);
      }
    }
  }

  assert.equal(watchtowers, 2);
  assert.equal(waystones, 2);
  assert.equal(shrines, 2);
  assert.equal(getWaystoneList(w).length, 2);
  assert.equal(getUnlockedWaystones(w).length, 0);
});

test('Atalaya revela mapa/cofres, Piedra de Senda persiste y Obelisco se reinicia por salida', () => {
  const w = createWorld(666);
  const beforePct = getExploredPercent(w);

  // Localizar primera atalaya y piedra
  let towerPos = null;
  let shrinePos = null;
  for (let y = 0; y < w.height; y += 1) {
    for (let x = 0; x < w.width; x += 1) {
      if (w.tiles[y][x] === 'watchtower' && !towerPos) towerPos = { x, y };
      if (w.tiles[y][x] === 'purify_shrine' && !shrinePos) shrinePos = { x, y };
    }
  }
  const stones = getWaystoneList(w);

  // Activar Atalaya
  const towerRes = activateWatchtower(w, towerPos.x, towerPos.y);
  assert.ok(towerRes.exploredPct > beforePct);
  assert.equal(w.revealedChests, true);
  assert.ok(towerRes.unopenedChests >= 1);

  // Desbloquear Piedra de Senda y teletransportar
  const ws = unlockWaystone(w, stones[0].x, stones[0].y);
  assert.equal(ws.newlyUnlocked, true);
  assert.equal(getUnlockedWaystones(w).length, 1);
  teleportPlayer(w, stones[0], 2.8);
  assert.deepEqual(w.playerPos, { x: stones[0].x, y: stones[0].y });

  // Marcar obelisco usado y repoblar encuentros (como al salir otra vez de Taberna)
  markShrineUsed(w, shrinePos.x, shrinePos.y);
  assert.equal(w.usedShrines[`${shrinePos.x},${shrinePos.y}`], true);

  populateWorldEncounters(w, 7777);
  assert.equal(w.revealedChests, false);
  assert.deepEqual(w.usedShrines, {});
  assert.equal(getUnlockedWaystones(w).length, 1);
});

test('restoreWorldMap migra mapas previos sin monumentos conservando niebla explorada', () => {
  const w = createWorld(888);
  const legacySaved = serializeWorldMap(w);
  // Simular mapa antiguo sin watchtower/waystone/purify_shrine ni unlockedWaystones
  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const t = legacySaved.tiles[y][x];
      if (t === 'watchtower' || t === 'waystone' || t === 'purify_shrine') {
        legacySaved.tiles[y][x] = 'road';
      }
    }
  }
  delete legacySaved.unlockedWaystones;
  legacySaved.fog[22][22] = 1;

  const migrated = restoreWorldMap(legacySaved);
  assert.ok(migrated);
  assert.equal(migrated.fog[22][22], 1);
  assert.equal(getWaystoneList(migrated).length, 2);
});

test('3 Áreas progresivas generan Portón en Áreas 1 y 2, Jefe propio e inspectMinimapTile funciona', () => {
  const a1 = createWorld(111, 222, 1);
  const a2 = createWorld(111, 222, 2);
  const a3 = createWorld(111, 222, 3);

  assert.equal(a1.areaId, 1);
  assert.equal(a2.areaId, 2);
  assert.equal(a3.areaId, 3);

  assert.equal(a1.enemies[`${a1.ruinsPos.x},${a1.ruinsPos.y}`], 'ruins_guardian');
  assert.equal(a2.enemies[`${a2.ruinsPos.x},${a2.ruinsPos.y}`], 'hollow_knight');
  assert.equal(a3.enemies[`${a3.ruinsPos.x},${a3.ruinsPos.y}`], 'mist_lord');

  const countTile = (w, t) =>
    w.tiles.reduce((acc, row) => acc + row.filter((c) => c === t).length, 0);

  assert.equal(countTile(a1, 'area_gate'), 1);
  assert.equal(countTile(a2, 'area_gate'), 1);
  assert.equal(countTile(a3, 'area_gate'), 0);

  // inspectMinimapTile identifica Taberna y devuelve null en niebla 0
  const tavInfo = inspectMinimapTile(a1, a1.tavernPos.x, a1.tavernPos.y, { unlockedAreas: [1] });
  assert.equal(tavInfo.title, 'TABERNA');
  a1.fog[0][0] = 0;
  delete a1.chests['0,0'];
  assert.equal(inspectMinimapTile(a1, 0, 0, { unlockedAreas: [1] }), null);
});
