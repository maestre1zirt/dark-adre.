---
description: Regla obligatoria de compatibilidad completa con mando (Gamepad), teclado y mouse para cualquier nueva función o interfaz en Dark Adre.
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
