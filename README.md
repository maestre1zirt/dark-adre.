# Dark Adre

> **Roguelite táctico por turnos de fantasía oscura en estética Retro Pixel Art PC-98 & CRT.**

Explora un valle persistente envuelto en niebla corrupta, administra los pasos de tu **Reloj de Mano Corrupto**, vence a los Jefes de cada área para obtener sus llaves, regresa a **El Último Rescoldo** para subir de nivel, forjar armas y comerciar con Varek… y sobrevive a la **muerte permanente**.

![Dark Adre — Portada PC-98](assets/title-bg.jpg)

---

## Características principales

- **Estética PC-98 Dark Fantasy & Filtro CRT:** paleta burdeos/sepia/marfil/dorado con tramado cruzado (*crosshatch dithering*), tipografía pixel (`Press Start 2P` + `VT323`), scanlines y filtro CRT alternable (`[C]`).
- **3 Áreas Progresivas Persistentes (24×24):**
  1. **Área 1 · Valle de Ceniza** *(Nv. rec. 1–3)* — Jefe: *Guardián de las Ruinas* (`Llave de Ceniza`).
  2. **Área 2 · Ciénaga Sombría** *(Nv. rec. 3–5)* — Jefe: *Caballero Hueco* (`Llave Abisal`).
  3. **Área 3 · Ciudadela del Abismo** *(Nv. rec. 5–7)* — Jefe Final: *Señor de la Niebla*.
- **Reloj de Mano Corrupto & Muerte Permanente:** sales con `40` pasos base (`+3` por punto en **Adaptación**). A mayor corrupción aumentan recompensas y daño, pero baja la precisión y los enemigos se vuelven más letales. Quedarte en `0` pasos o caer en combate borra la ranura activa de forma permanente.
- **Combate Táctico Profundo (`3 × 2`, `[1]`–`[6]`):**
  - **Postura (`⛨`), Quiebre y Guardia / Parry:** `[1]` Ataque Rápido (`+1 ⚡`, `-1 ⛨`), `[2]` Rompeguardia (`-2 ⛨`), `[3]` Guardia / Parry (`-55%` daño, bloquea Veneno/Sangrado/Aturdir/Robo, `+1 ⚡` y **Contraataque**). Al bajar la Postura a `0`, el enemigo queda **¡QUEBRADO!** (cancela su próximo ataque y recibe `+40%` de daño).
  - **Impulso (`0–3 ⚡`) y Kits de Clase:** `[4]` **Táctica (`1 ⚡`)** (*Tajo Desgarrador* con Sangrado+Furia / *Paso Venenoso* con Veneno+Vulnerable+Evasión) y `[5]` **Remate (`2 ⚡`)** (*Ejecución Brutal* / *Asesinar*), más `[6]` Poción Rápida (acción libre).
  - **Intención Telegrafiada (`PRÓXIMA ACCIÓN`), Fase II de Jefes (`≤ 50% HP`), 10 ilustraciones PC-98**, VFX animados y números flotantes.
- **Progresión, Mochila, Forja y Tienda:**
  - 2 clases jugables (*Berserker* y *Pícaro/a*, variantes M/F con nombre personalizado), 5 atributos asignables al subir nivel (`VIDA`, `ARMADURA`, `ATAQUE`, `SUERTE`, `ADAPTACIÓN`).
  - Catálogo de **10 armas** con rarezas (*Común → Maldito*) y rasgos propios, **6 armaduras**, **6 amuletos** y **6 anillos**, comparador de estadísticas en vivo, **Forja `+1` a `+3`**, **Tienda de Varek** y **3 ranuras manuales de guardado**.
  - Monumentos en mapa: **Atalayas**, **Piedras de Senda** (viaje rápido), **Obeliscos Purificadores**, **Hogueras**, **Cofres** y **Portones Sellados** con minimapa interactivo.
- **Banda Sonora Híbrida (MP3 + Sintetizador FM PC-98):** pistas MP3 personalizadas en `assets/audio/` para **Menú Principal**, **Taberna**, **Exploración** y **Jefes (Fase I y II)**, junto al sintetizador FM de 64 pasos y SFX retro en Web Audio API, alternable en **Opciones** (`BANDA SONORA`).
- **Mesa de Cartas de Varek — Combate Táctico por Energía (`v0.2.0`–`v0.2.5`):**
  - **Catálogo de 19 cartas y mazos de clase:** cartas de *Ataque*, *Defensa/Bloqueo*, *Táctica* y *Campo* con mazos iniciales de 12 cartas para *Berserker* y *Pícara*, `3 ⚡/turno`, mano en abanico de alto relieve de 5 cartas, barajado automático y 3 desafíos en la Taberna (*Práctica Gratis*, *Mesa de Apuestas* y *Sombra del Valle*).
  - **Cartas de Campo con arena dinámica (3 turnos):** *Hoguera*, *Niebla Carmesí*, *Páramo Férreo* y *Ciénaga Maldita* transforman el fondo PC-98 del tablero (`5` escenarios ilustrados en `assets/cards/`), proyectan partículas atmosféricas y aplican bufos/nerfeos globales reflejados en tiempo real sobre las cartas.
  - **Duelo competitivo y retroalimentación audiovisual:** jugada rival oculta (sin spoilers anticipados), revelación central de la carta jugada con su resultado exacto, VFX por categoría y SFX retro diferenciados para cada carta y cambio de terreno.
  - **Catálogo y Visor 3D Interactivo (`v0.2.5`):** pestañas `MI MAZO (12)` y `CATÁLOGO (19)` dentro de la Mesa de Cartas con contador de progreso (`8/19` cartas ilustradas en estilo PC-98, incluyendo *Estocada Perforante*). Al seleccionar cualquier carta se abre un visor centrado con inclinación y brillo dinámico al mover el cursor, giro libre 360° en 3D (`W/A/S/D` o arrastrando), reverso PC-98 propio con volteo `180°` (`F`) y navegación `◀ / ▶` por todo el mazo o catálogo.
- **100% Jugable con Teclado, Mando (Gamepad) y Mouse simultáneamente.**

---

## Controles

| Acción | Teclado | Mando (Xbox / PlayStation / Genérico) |
| :--- | :--- | :--- |
| Moverse / Navegar 2D | `W A S D` / `Flechas` | `D-Pad` / `Stick Izquierdo` |
| Confirmar / Atacar | `Enter` / `Espacio` | `A` / `✕` |
| Cancelar / Volver / Cerrar | `Esc` | `B` / `○` |
| Abrir / Cerrar Mochila | `I` | `Y` / `△` o `Start` |
| Equipar o usar rápido en Mochila | `E` | `X` / `□` |
| Saltar a acciones (Mochila) / Velocidad `1X–2X` (Combate) | `Tab` | `LB` / `RB` (`L1` / `R1`) |
| Pociones rápidas al explorar (`P1` / `P2`) | `1` / `2` | `LB` / `RB` (`L1` / `R1`) |
| Atajos directos en combate | `1` Rápido · `2` Rompeguardia · `3` Guardia/Parry · `4` Táctica (`1⚡`) · `5` Remate (`2⚡`) · `6` Poción | Cursor 2D `D-Pad` + `A` / `✕` |
| Mesa de Cartas (Duelo) | `1`–`5` Jugar carta · `E` Fin de turno | `D-Pad + A / ✕` Jugar · `RB` Fin de turno |
| Visor 3D de Cartas | `← / →` Navegar · `W/A/S/D` o arrastrar mouse para girar 3D · `F` Voltear `180°` · `R` Centrar · `Esc` Volver | `◀ / ▶` o `LB / RB` Navegar · `▲ / ▼` Inclinar · `A / Y` Voltear · `B` Volver |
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

El proyecto incluye una suite de **`74` pruebas unitarias** con `node:test` cubriendo combate clásico, combate de cartas por energía, terrenos y catálogo ilustrado, corrupción, generación de mundos/áreas, guardado en 3 slots, inventario/forja/tienda, audio, teclado 2D y mando:

```bash
node --test
```

---

## Estructura del proyecto

```text
dark-adre/
├── index.html             # Contenedor 16:9 CRT y paneles principales
├── server.js              # Servidor estático puro en Node.js (puerto 3000)
├── assets/                # Arte PC-98 (fondos, retratos, 10 enemigos/jefes, cards/ cartas y terrenos) y audio/ (MP3)
├── styles/main.css        # Estética PC-98, filtro CRT, animaciones, visor 3D y VFX
├── src/
│   ├── main.js            # Bucle principal, renderizado y despachador unificado
│   ├── audio/             # Motor híbrido MP3 + Sintetizador FM PC-98 y estado de audio
│   ├── data/              # Áreas, cartas (cards.js), clases, enemigos, ítems, eventos, lore y version.js
│   ├── engine/            # Combate clásico, duelo de cartas (cardCombat.js), corrupción, mundo 24×24, estado y 3 slots
│   ├── input/             # Controlador de Gamepad API (mando estándar)
│   └── ui/                # Vistas (Taberna, Mesa de Cartas y Visor 3D, Combate, Mochila, Tienda, Minimapa, Teclado 2D)
└── tests/                 # Suite de pruebas automatizadas (node --test)
```

---

## Novedades recientes (`v0.2.0` – `v0.2.5`)

- **`v0.2.5` — Visor 3D Interactivo y *Estocada Perforante*:** pestañas `MI MAZO (12)` y `CATÁLOGO (19)` en la Mesa de Cartas con contador `8/19 ILUSTRADAS`, integración del arte PC-98 de *Estocada Perforante* y visor modal 3D centrado con inclinación/brillo al pasar el cursor, giro libre 360°, volteo `180°` hacia reverso PC-98 y navegación `◀ / ▶`.
- **`v0.2.4` — Arena abierta, terrenos dinámicos y jugada rival visible:** fondos PC-98 por terreno activo en todo el tablero, partículas ambientales, carta jugada revelada en el centro con su desenlace y nuevos SFX dedicados por tipo de carta.
- **`v0.2.3` — Mesa amplia, cartas en abanico y VFX dedicados:** reestructuración del tablero de cartas con abanico en alto relieve, efectos visuales específicos por ataque/defensa/táctica/campo y mejor legibilidad de vidas, escudos y estados.
- **`v0.2.2` — Primeras cartas ilustradas PC-98:** diseño e integración de las primeras ilustraciones pixel art 16:9 (*Hachazo Desgarrador*, *Guardia de Acero*, *Grito de Furia* y *Campo: Hoguera*) junto al marco panorámico con gema de energía.
- **`v0.2.1` — Modo competitivo y encuadre de retratos:** eliminación de las intenciones anticipadas del rival en Mesa de Cartas y ajuste fijo de retratos sin recorte vertical.
- **`v0.2.0` — Motor de combate táctico por cartas en la Taberna:** estreno de la Mesa de Cartas de Varek con `19` cartas, energía (`3 ⚡/turno`), cartas de Campo de 3 turnos y 3 rivales apostando oro.
