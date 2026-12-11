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
- **Combate Táctico Profundo:**
  - **Intención Telegrafiada** (`PRÓXIMA ACCIÓN`), **Veneno (3T)**, **Sangrado (2T)**, **Aturdimiento Táctico (1T)** con postura **`DEFENDER (-50%)`** y **Fase II de Jefes (`≤ 50% HP`)**.
  - **10 ilustraciones PC-98 personalizadas** para los 7 enemigos y 3 Jefes en combate, más VFX animados y números flotantes.
- **Progresión, Mochila, Forja y Tienda:**
  - 2 clases jugables (*Berserker* y *Pícaro/a*, variantes M/F con nombre personalizado), 5 atributos asignables al subir nivel (`VIDA`, `ARMADURA`, `ATAQUE`, `SUERTE`, `ADAPTACIÓN`).
  - Catálogo de **10 armas** con rarezas (*Común → Maldito*) y rasgos propios, **6 armaduras**, **6 amuletos** y **6 anillos**, comparador de estadísticas en vivo, **Forja `+1` a `+3`**, **Tienda de Varek** y **3 ranuras manuales de guardado**.
  - Monumentos en mapa: **Atalayas**, **Piedras de Senda** (viaje rápido), **Obeliscos Purificadores**, **Hogueras**, **Cofres** y **Portones Sellados** con minimapa interactivo.
- **Música PC-98 FM Dinámica y SFX en Web Audio API:** sintetizador FM puro de 64 pasos (4 capas simultáneas, cero archivos MP3 externos) que escala dinámicamente desde la Taberna hasta la **Fase II de Jefes**.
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
| Atajos directos en combate | `1` Rápido · `2` Fuerte/Defender · `3` Poción · `4` Habilidad | Cursor `D-Pad` + `A` / `✕` |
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

El proyecto incluye una suite de pruebas unitarias con `node:test` cubriendo combate, corrupción, generación de mundos/áreas, guardado en 3 slots, inventario/forja/tienda, audio, teclado 2D y mando:

```bash
node --test
```

---

## Estructura del proyecto

```text
dark-adre/
├── index.html             # Contenedor 16:9 CRT y paneles principales
├── server.js              # Servidor estático puro en Node.js (puerto 3000)
├── assets/                # Arte PC-98 (fondos, retratos, 10 enemigos y jefes)
├── styles/main.css        # Estética PC-98, filtro CRT, animaciones y VFX
├── src/
│   ├── main.js            # Bucle principal, renderizado y despachador unificado
│   ├── audio/             # Sintetizador FM PC-98 (64 pasos) y estado de audio
│   ├── data/              # Áreas, clases, enemigos, ítems, eventos y lore
│   ├── engine/            # Combate, corrupción, mundo 24×24, estado y 3 slots
│   ├── input/             # Controlador de Gamepad API (mando estándar)
│   └── ui/                # Vistas (Taberna, Combate, Mochila, Tienda, Minimapa, Teclado 2D)
└── tests/                 # Suite de pruebas automatizadas (node --test)
```
