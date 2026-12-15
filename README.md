# Dark Adre

> **Deckbuilder táctico de mundo abierto en fantasía oscura, estética Retro Pixel Art PC-98 & Filtro CRT (`v0.4.1`).**

Explora un mapa continuo `64×64` dividido en 4 regiones sin límites de pasos ni corrupción, combate contra monstruos y jefes con **mazos de cartas por energía (`3 ⚡/turno`)**, arma tu estrategia en el **Grimorio**, abre **sobres de 3 cartas**, canaliza **Hogueras Tácticas** y **Santuarios de Transmutación**, y apuesta u obtén refuerzos en **El Último Rescoldo** junto a Varek.

![Dark Adre — Portada PC-98](assets/title-bg.jpg)

---

## Galería de Cartas PC-98 (`19 / 19` ilustradas)

Cada carta del catálogo cuenta con ilustración pixel art retro PC-98 dedicada, visor interactivo `3D` con reverso propio y efectos visuales/sonoros diferenciados en mesa:

<table>
  <tr>
    <td align="center">
      <img src="assets/cards/card-execution-edge.jpg" width="180" alt="Ejecución Brutal"><br>
      <strong>Ejecución Brutal · 2⚡</strong><br>
      <sub>Ataque · Perforación</sub>
    </td>
    <td align="center">
      <img src="assets/cards/card-savage-cleave.jpg" width="180" alt="Hachazo Desgarrador"><br>
      <strong>Hachazo Desgarrador · 2⚡</strong><br>
      <sub>Ataque · Sangrado</sub>
    </td>
    <td align="center">
      <img src="assets/cards/card-bastion-wall.jpg" width="180" alt="Muro de Hierro"><br>
      <strong>Muro de Hierro · 2⚡</strong><br>
      <sub>Defensa · Escudo y Armadura</sub>
    </td>
    <td align="center">
      <img src="assets/cards/card-riposte-stance.jpg" width="180" alt="Parry y Réplica"><br>
      <strong>Parry y Réplica · 1⚡</strong><br>
      <sub>Bloqueo · Contraataque</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="assets/cards/card-battle-fury.jpg" width="180" alt="Grito de Furia"><br>
      <strong>Grito de Furia · 1⚡</strong><br>
      <sub>Táctica · Furia y Robo</sub>
    </td>
    <td align="center">
      <img src="assets/cards/card-blood-pact.jpg" width="180" alt="Pacto Carmesí"><br>
      <strong>Pacto Carmesí · 0⚡</strong><br>
      <sub>Táctica · Sacrificio y +2⚡</sub>
    </td>
    <td align="center">
      <img src="assets/cards/card-field-crimson.jpg" width="180" alt="Campo: Niebla Carmesí"><br>
      <strong>Niebla Carmesí · 1⚡</strong><br>
      <sub>Campo · +35% ATQ Global</sub>
    </td>
    <td align="center">
      <img src="assets/cards/card-field-hearth.jpg" width="180" alt="Campo: Hoguera"><br>
      <strong>Campo: Hoguera · 1⚡</strong><br>
      <sub>Campo · Escudo y Curación</sub>
    </td>
  </tr>
</table>

---

## Cómo se juega (Nueva experiencia `v0.4.1`)

### 1. Mundo Abierto `64×64` en 4 regiones
Partes desde la Taberna central **`(32, 32)` (*El Último Rescoldo*)** hacia 4 cuadrantes despejados, libres de la mecánica anterior de límite de pasos por corrupción:
- **Valle de Ceniza** *(Nv. rec. 1–3)* — Jefe: *Guardián de las Ruinas*.
- **Ciénaga Sombría** *(Nv. rec. 3–5)* — Jefe: *Caballero Hueco*.
- **Páramo Férreo** *(Nv. rec. 3–6)* — Terreno pétreo y emboscadas pesadas.
- **Ciudadela Abisal** *(Nv. rec. 5–7)* — Jefe Final: *Señor de la Niebla*.

Cada región incluye exactamente **1 Atalaya** (al activarla revela toda esa región en el mapa y entrega un sobre de 3 cartas), **1 Piedra de Senda**, **1 Santuario** y **1 Hoguera**, además de cofres y encuentros.

### 2. Combate Táctico por Cartas y Energía (`3 ⚡/turno`)
Tanto las batallas del mundo abierto como los desafíos de la **Mesa de Cartas de Varek** usan el motor táctico de mazos:
- **Mano en abanico de 5 cartas** contra una **IA táctica con mano oculta** capaz de ejecutar combos por energía, defenderse ante peligro y perforar escudos.
- **Cartas de Campo (3 turnos):** *Hoguera*, *Niebla Carmesí*, *Páramo Férreo* y *Ciénaga Maldita* cambian el fondo del tablero PC-98, activan partículas ambientales y aplican bufos/nerfeos globales en tiempo real.
- **Sistema de Combos progresivos (`x2` a `x5`):** jugar varias cartas seguidas escala rayos VFX en cartas, retratos y tablero junto a acordes FM ascendentes.
- **Visor 3D Interactivo (`19/19`):** examina cualquier carta del mazo o catálogo en 3D con giro libre `360°`, brillo dinámico y volteo `180°` para ver su reverso PC-98.

### 3. Construcción de Mazo, Monumentos y Tienda de Cartas
- **Grimorio (`MI MAZO [I]`):** personaliza el mazo activo de tu clase (**`10` a `16` cartas**, máximo `3` copias por carta), filtra tu colección, inspecciona cartas en `3D` o accede a la **Bolsa** clásica. Todo persiste en **3 ranuras de guardado**.
- **Sobres de 3 Cartas:** al abrir **Cofres**, activar una **Atalaya** por primera vez o vencer enemigos del mundo abierto, se abre un sobre para elegir **1 entre 3 cartas** del bioma o **Omitir (+Oro)**.
- **Hogueras Tácticas:** restauran el **100% de tu HP** y otorgan **1 bendición para el próximo duelo** (*Brasa de Energía `+1⚡ T1`*, *Égida de Ceniza `+6 ESC`*, *Llama de Furia `2T`* o *Visión del Rescoldo `+1 CARTA`*).
- **Santuarios de Transmutación:** elige entre **Transmutar** 1 carta del mazo por otra (`+20% HP`), **Depurar** 1 carta sobrante (`+18 Oro` y `+1 Conocimiento`) o abrir un **Sobre Rúnico** del bioma (`+25% HP` y 3 cartas).
- **Tienda de Cartas de Varek:** pestañas **Cartas y Sobres** (4 sobres por bioma + 6 cartas sueltas) y **Equipo y Pociones**, compartiendo un único inventario de **Oro** entre Mesa de Cartas, Taberna y Mundo Abierto.
- **Piedras de Senda:** desbloquean **Viaje Rápido gratuito** directo desde la Taberna o la exploración.

---

## Características técnicas y audiovisuales

- **Estética PC-98 Dark Fantasy & Filtro CRT:** paleta burdeos/sepia/marfil/dorado con tramado cruzado, tipografía pixel (`Press Start 2P` + `VT323`), scanlines y CRT alternable (`[C]`).
- **2 Clases Jugables y Progresión:** *Berserker* y *Pícaro/a* (variantes M/F con nombre personalizado), 5 estadísticas asignables al subir nivel (`VIDA`, `ARMADURA`, `ATAQUE`, `SUERTE`, `ADAPTACIÓN`), equipamiento, pociones y forja `+1` a `+3`.
- **Banda Sonora Híbrida (MP3 + Sintetizador FM PC-98):** pistas personalizadas en `assets/audio/` para Menú Principal, Taberna, Exploración y Jefes junto al motor FM Web Audio API, alternable en Opciones.
- **100% Jugable con Teclado, Mando (Gamepad) y Mouse simultáneamente.**

---

## Controles

| Acción | Teclado | Mando (Xbox / PlayStation / Genérico) |
| :--- | :--- | :--- |
| Moverse / Navegar 2D | `W A S D` / `Flechas` | `D-Pad` / `Stick Izquierdo` |
| Confirmar / Interactuar | `Enter` / `Espacio` | `A` / `✕` |
| Cancelar / Volver / Cerrar | `Esc` | `B` / `○` |
| Abrir / Cerrar Grimorio (`Mi Mazo`) | `I` | `Y` / `△` o `Start` |
| Combate de Cartas | `1`–`5` Jugar carta · `E` Fin de turno · `Esc` Huir | `D-Pad + A / ✕` Jugar · `RB` Fin de turno |
| Visor 3D de Cartas | `← / →` Navegar · `W/A/S/D` o arrastrar mouse para girar · `F` Voltear `180°` · `R` Centrar · `Esc` Volver | `◀ / ▶` o `LB / RB` Navegar · `▲ / ▼` Inclinar · `A / Y` Voltear · `B` Volver |
| Pociones rápidas al explorar (`P1` / `P2`) | `1` / `2` | `LB` / `RB` (`L1` / `R1`) |
| Guía y Controles | `H` | `Select` / `Back` |
| Alternar Audio / Filtro CRT | `M` / `C` | Desde menús / Opciones |

---

## Cómo ejecutarlo localmente

Requiere **Node.js 18+** (cero dependencias externas de `npm`).

```bash
git clone https://github.com/maestre1zirt/dark-adre..git
cd dark-adre.
node server.js
```

Luego abre tu navegador en **`http://localhost:3000/`**.

---

## Pruebas automáticas

El proyecto incluye una suite de **`86` pruebas unitarias** con `node:test` que cubren motor de cartas por energía, IA rival y combos, pools de sobres por bioma, bendiciones de hoguera, santuarios, tienda de cartas, Grimorio y persistencia en 3 slots, mundo abierto `64×64` con monumentos, audio, navegación 2D y mando:

```bash
node --test
```

---

## Estructura del proyecto

```text
dark-adre/
├── index.html             # Contenedor 16:9 CRT y paneles principales
├── server.js              # Servidor estático puro en Node.js con soporte HTTP Range (puerto 3000)
├── assets/                # Arte PC-98 (fondos, retratos, 10 enemigos/jefes, 19 cartas y terrenos) y audio/ (MP3)
├── styles/main.css        # Estética PC-98, filtro CRT, visor 3D, VFX de combos y modales de cartas
├── src/
│   ├── main.js            # Bucle principal, exploración, duelos y flujo de modales
│   ├── audio/             # Motor híbrido MP3 + Sintetizador FM PC-98 y estado de audio
│   ├── data/              # Áreas, cartas/sobres/bendiciones (cards.js), clases, enemigos, ítems, eventos y version.js
│   ├── engine/            # Duelo de cartas (cardCombat.js), mundo 64×64 (world.js), estado/grimorio (state.js) y 3 slots
│   ├── input/             # Controlador de Gamepad API (mando estándar)
│   └── ui/                # Vistas (Taberna, Mesa/Duelo/Visor 3D, Grimorio, Sobres, Tienda, Mochila, Minimapa, Teclado 2D)
└── tests/                 # Suite de 86 pruebas automatizadas (node --test)
```

---

## Novedades (`v0.3.0` – `v0.4.1`)

- **`v0.4.1` — Hogueras Tácticas, Santuarios de Transmutación y Tienda de Cartas:** bendiciones tácticas de Hoguera aplicables al siguiente duelo, Santuarios para transmutar o depurar cartas del mazo, Tienda de Varek renovada con pestaña **Cartas y Sobres** y Oro unificado con la Mesa de Cartas.
- **`v0.4.0` — Grimorio Constructor de Mazo y Sobres de 3 Cartas:** editor persistente `MI MAZO [I]` (`10`–`16` cartas, máx. `3` copias), colección progresiva y sobres de 3 cartas en Cofres, Atalayas nuevas y victorias del mundo abierto.
- **`v0.3.3` — Mapa Abierto en 4 regiones despejadas:** reestructuración del mundo `64×64` con cuadrantes despejados, `1` Atalaya / Piedra / Santuario / Hoguera por región, revelación regional completa al activar una Atalaya y nuevos sprites de terreno por bioma.
- **`v0.3.2` — Foco seguro en duelos y barra inferior compacta:** corrección del cursor para no seleccionar `HUIR [ESC]` por defecto entre turnos y compactación de la barra inferior en exploración.
- **`v0.3.1` — Catálogo `19/19` ilustrado:** completadas las 11 ilustraciones PC-98 faltantes para todo el catálogo de cartas.
- **`v0.3.0` — Mundo abierto continuo y combate unificado por cartas:** eliminación del límite de pasos por corrupción, combate de cartas integrado en todo el mapa y combos progresivos con VFX y audio FM.
