---
description: Reglas obligatorias del proyecto Dark Adre: compatibilidad completa con mando (Gamepad), teclado y mouse, y estilo gráfico retro pixel art japonés con temática dark (PC-98 / CRT).
---

# Regla de Proyecto — Compatibilidad Obligatoria con Mando (Gamepad)

Cualquier pantalla, modal, mecánica, menú o cambio visual que se implemente en **Dark Adre** debe ser **100% jugable con mando (Gamepad)** desde el primer día:

1. **Soporte nativo e inmediato con mando:**
   - Toda nueva interacción debe conectarse al controlador [gamepadController.js](src/input/gamepadController.js) y al despachador unificado `handleUnifiedAction` en [main.js](src/main.js).
   - Nunca introducir pantallas, ventanas ni minijuegos que dependan exclusivamente de clic, arrastre (*drag & drop*) o hover del mouse sin alternativa completa con **D-Pad / Stick Izquierdo + `A/✕` (`confirm`) + `B/○` (`cancel`)**.

2. **Simultaneidad Teclado + Mando + Mouse:**
   - El jugador debe poder alternar libremente entre mando, teclado (`WASD`/Flechas + `Enter`/`Espacio` + atajos) y mouse en cualquier instante, sin selectores ni modos excluyentes.

3. **Foco visual PC-98 y ergonomía en cuadrículas/listas:**
   - Todo elemento interactivo nuevo debe ser alcanzable con el foco visual `.kbd-active` (`▶`), respetar la navegación espacial 2D (`findSpatialNavTargetIndex` en [modalKeyboard.js](src/ui/modalKeyboard.js)) cuando haya múltiples columnas o filas, y nunca atrapar al usuario sin opción de retroceso (`B/○` / `Esc`).
   - En modales con panel de detalles o acciones (tipo Mochila/Tienda), facilitar el salto directo al botón principal o atajos de 1 botón (`X/□`, `LB/RB`, `[E]`, `[Tab]`).

4. **Documentación y verificación antes de entregar:**
   - Si una nueva mecánica agrega un botón o uso especial en el mando, actualizar la ventana de **Ayuda** (`openHelpModal` en [main.js](src/main.js)) y añadir pruebas unitarias si se amplía [gamepadController.js](src/input/gamepadController.js) o [modalKeyboard.js](src/ui/modalKeyboard.js).

---

# Regla de Proyecto — Estilo Gráfico Retro Pixel Art Japonés (Temática Dark)

Toda la parte gráfica, visual, de interfaz y de assets de **Dark Adre** debe trabajarse **siempre** bajo un estilo **retro pixel art japonés de temática dark** (inspirado en juegos japoneses clásicos PC-98 de los años 80/90 y estética CRT):

1. **Coherencia artística obligatoria en cada cambio visual:**
   - Respetar el pixel art nítido (`image-rendering: pixelated`), el tramado de píxeles (*crosshatch dithering*), la paleta oscura burdeos/sepia/marfil/dorado y el ambiente de fantasía oscura descrito en [dark-adre-pc98-art](.agents/skills/dark-adre-pc98-art/SKILL.md).
   - Nunca introducir estilos modernos ajenos al juego (como *flat UI* tipo SaaS, *glassmorphism*, ilustraciones vectoriales suaves o gradientes neón).

2. **Integración con el marco CRT y tipografía retro:**
   - Toda nueva pantalla, modal, retrato, ícono o efecto visual debe integrarse dentro del contenedor `#crt-screen` (`16:9`), respetar la capa `.crt-overlay` y usar las tipografías pixeladas del proyecto (`Press Start 2P` y `VT323`).

3. **Generación de assets y verificación visual:**
   - Al crear o editar ilustraciones, sprites o fondos, mantener la estética japonesa retro *dark fantasy* de PC-98 sin texto ni marcos incrustados en la imagen, y verificar visualmente en el navegador que el resultado encaja con el resto del juego.
