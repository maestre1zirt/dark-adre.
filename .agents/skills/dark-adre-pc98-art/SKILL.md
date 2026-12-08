---
name: dark-adre-pc98-art
description: >-
  Enforces Dark Adre's mandatory Retro Pixel Art / Dark Fantasy PC-98 aesthetic
  and CRT/Lo-fi filter across all screens, portraits, tiles, sprites, and UI
  components. Use whenever designing, generating, or editing any visual asset,
  layout, or UI screen in Dark Adre.
---

# Dark Adre — Estética Retro Pixel Art PC-98 & CRT

Todo trabajo visual, de interfaz o de assets en **Dark Adre** debe respetar estrictamente esta línea artística sin mezclar estilos modernos.

## 1. Principios Visuales Obligatorios

1. **Retro Pixel Art / Dark Fantasy Pixel Art (estilo PC-98):**
   - Combina **sprites pequeños de 8/16-bit** nítidos en el mapa y en los íconos (`image-rendering: pixelated`) con **retratos y escenarios detallados de fantasía oscura** inspirados en los juegos japoneses de PC de los años 80 y 90 (*PC-98*).
   - Usa una **paleta de colores muy limitada** y coherente:
     - Negros/burdeos profundos: `#070406`, `#10070b`, `#140b0f`, `#180d12`, `#2c161e`
     - Sombras sepia/vino: `#5c333b`, `#9e6b5c`
     - Pergamino/marfil para luces y texto: `#dec2a6`, `#fff4e3`
     - Acentos dorados y carmesí apagados: `#7d6448`, `#d4a957`, `#b93c3c`
   - Emplea **mucho dithering** (tramado de píxeles / *crosshatch dithering*) para construir sombras, iluminación de hogueras, niebla y volumen en lugar de degradados suaves modernos.

2. **Estética CRT / Lo-fi:**
   - Toda la experiencia vive dentro del contenedor `#crt-screen` con relación `16:9` y bordes ligeramente curvos (`border-radius: 10px`).
   - Mantén siempre activa la capa `.crt-overlay` (con opción de alternar vía `[C]` o Opciones): **scanlines horizontales**, viñeta oscura en las esquinas y sombreado de monitor de tubo antiguo.

3. **Interfaz Multipanel Retro (estilo CRPG / Loop Hero):**
   - Marcos rígidos de 2px (`#7d6448`, activo `#d4a957`) con fondos sólidos oscuros `#180d12` / `#10070b`.
   - Tipografía pixelada (`'Press Start 2P'` para títulos/etiquetas y `'VT323'` para textos largos), sin *glassmorphism*, sin sombras difusas modernas tipo SaaS ni gradientes brillantes de neón.

## 2. Reglas al Generar o Modificar Assets / UI

- Al pedir ilustraciones nuevas con `image-generator`, especificar explícitamente:
  - *"1990s PC-98 Japanese pixel art"*, *"heavy crosshatch dithering"*, paleta exacta (`#140b0f`, `#2c161e`, `#5c333b`, `#9e6b5c`, `#dec2a6`), y *"NO text, NO UI frames"* para que el texto y los marcos siempre se rendericen nítidos por código.
- En CSS/Canvas:
  - Aplicar `image-rendering: pixelated;` en todas las imágenes de retratos, sprites y `<canvas>`.
  - Nunca añadir barras de desplazamiento innecesarias en la ventana principal (`16:9` contenido dentro del viewport).

## 3. Lista de Verificación Visual

Antes de cerrar cualquier cambio visual en Dark Adre:
1. Comprobar que el nuevo componente conserva los bordes `#7d6448` / `#d4a957` y la paleta burdeos/sepia/marfil.
2. Confirmar que el filtro `.crt-overlay` cubre la nueva pantalla y no bloquea clics (`pointer-events: none`).
3. Verificar que los nuevos assets `.jpg` cargan con `200 OK` y no rompen la coherencia PC-98 al inspeccionarlos.
