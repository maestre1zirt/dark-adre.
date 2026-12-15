import { getCardData } from './cards.js';
import { addItem, getActiveDeck, transmuteCardInDeck } from '../engine/state.js';

export const WORLD_EVENTS = {
  blood_altar: {
    id: 'blood_altar',
    title: 'ALTAR DE CENIZA',
    description:
      'Un altar antiguo cubierto de hollín aún guarda brasas tibias. Puedes ofrendar vitalidad por oro y saber, o descansar junto al fuego.',
    choices: [
      {
        label: 'Ofrecer sangre (-6 HP, +16 Oro, +1 Conoc.)',
        apply(run, meta) {
          run.player.hp = Math.max(1, run.player.hp - 6);
          run.player.gold += 16;
          meta.knowledge += 1;
          return 'Ofrendas unas gotas sobre la piedra: obtienes +16 Oro y +1 Conocimiento.';
        },
      },
      {
        label: 'Descansar junto a las brasas (+10 HP)',
        apply(run) {
          const healed = Math.min(run.player.maxHp - run.player.hp, 10);
          run.player.hp += healed;
          return `El calor de las brasas cierra tus heridas (+${healed} HP).`;
        },
      },
    ],
  },
  fallen_corpse: {
    id: 'fallen_corpse',
    title: 'CAMPAMENTO ABANDONADO',
    description:
      'Un viajero cayó junto al sendero aferrado a su morral de provisiones y mapas viejos.',
    choices: [
      {
        label: 'Recoger provisiones (+12 Oro, Poción menor)',
        apply(run) {
          run.player.gold += 12;
          const added = addItem(run.player, 'potion_minor');
          return `Recoges +12 Oro${added.added ? ' y una Poción menor' : ' (inventario lleno)'}.`;
        },
      },
      {
        label: 'Estudiar sus mapas y honrarlo (+2 Conoc., +5 HP)',
        apply(run, meta) {
          meta.knowledge += 2;
          const healed = Math.min(run.player.maxHp - run.player.hp, 5);
          run.player.hp += healed;
          return `Honras sus restos y estudias su diario: +2 Conocimiento y +${healed} HP.`;
        },
      },
    ],
  },
  dark_spring: {
    id: 'dark_spring',
    title: 'MANANTIAL ANTIGUO',
    description:
      'Agua cristalina y helada brota entre raíces centenarias en mitad del bosque.',
    choices: [
      {
        label: 'Beber del manantial (+18 HP)',
        apply(run) {
          const healed = Math.min(run.player.maxHp - run.player.hp, 18);
          run.player.hp += healed;
          return `Bebes agua pura del valle y recuperas +${healed} HP.`;
        },
      },
      {
        label: 'Llenar un frasco y refrescarte (Poción menor, +6 HP)',
        apply(run) {
          const healed = Math.min(run.player.maxHp - run.player.hp, 6);
          run.player.hp += healed;
          const added = addItem(run.player, 'potion_minor');
          return `Recuperas +${healed} HP${added.added ? ' y guardas una Poción menor' : ''}.`;
        },
      },
    ],
  },
  wandering_card_peddler: {
    id: 'wandering_card_peddler',
    title: 'MERCADER ERRANTE DE CARTAS',
    description:
      'Un encapuchado abre un estuche tallado con naipes antiguos bajo los árboles quemados.',
    choices: [
      {
        label: 'Comprar sobre misterioso (-14 Oro → Elige 1 de 3 cartas)',
        canSelect: (run) => (run?.player?.gold || 0) >= 14,
        apply(run, _meta, ctx = {}) {
          if ((run.player.gold || 0) < 14) {
            return { message: 'No tienes 14 Oro suficientes para el sobre.', openCardPack: null };
          }
          run.player.gold -= 14;
          return {
            message: 'Compras un sobre sellado al mercader errante (-14 Oro).',
            openCardPack: {
              title: 'SOBRE DEL MERCADER ERRANTE',
              subtitle: 'Escoge 1 carta del mercader o cámbiala por Oro.',
              rewardLine: 'Adquirido por 14 Oro en el camino',
              poolKey: ctx?.biomeId || 'ash_valley',
              skipGoldBonus: 10,
            },
          };
        },
      },
      {
        label: 'Intercambiar historias de batalla (+8 Oro, +1 Conoc.)',
        apply(run, meta) {
          run.player.gold += 8;
          meta.knowledge += 1;
          return 'Compartes relatos del valle: obtienes +8 Oro y +1 Conocimiento.';
        },
      },
    ],
  },
  card_swap_altar: {
    id: 'card_swap_altar',
    title: 'ALTAR DEL PACTO DE CARTAS',
    description:
      'Una losa grabada con símbolos arcanos vibra frente a tu mazo, pidiendo intercambio o sangre.',
    choices: [
      {
        label: 'Transmutar 1 carta aleatoria del mazo (+12 HP)',
        apply(run, meta, ctx = {}) {
          const rng = typeof ctx?.rng === 'function' ? ctx.rng : Math.random;
          const deck = getActiveDeck(meta, run.classId);
          const pickedId = deck[Math.floor(rng() * deck.length)];
          const res = transmuteCardInDeck(meta, run.classId, pickedId, { mode: 'transmute', rng });
          const healed = Math.min(run.player.maxHp - run.player.hp, 12);
          run.player.hp += healed;
          if (!res.ok) {
            return `El altar sella una grieta menor (+${healed} HP).`;
          }
          const oldName = getCardData(res.removedCardId)?.name || res.removedCardId;
          const newName = getCardData(res.addedCardId)?.name || res.addedCardId;
          return `Altar de transmutación: ${oldName} → ${newName} (+${healed} HP).`;
        },
      },
      {
        label: 'Pacto de sangre (-8 HP → Sobre de 3 cartas del bioma)',
        apply(run, _meta, ctx = {}) {
          const hpCost = Math.min(Math.max(0, run.player.hp - 1), 8);
          run.player.hp -= hpCost;
          return {
            message: `Sellas el pacto (-${hpCost} HP) y emerge un sobre del bioma.`,
            openCardPack: {
              title: 'PACTO DE CARTAS',
              subtitle: 'Escoge 1 carta del altar o cámbiala por Oro.',
              rewardLine: `Ofrenda de sangre (-${hpCost} HP)`,
              poolKey: ctx?.biomeId || 'ash_valley',
              skipGoldBonus: 10,
            },
          };
        },
      },
      {
        label: 'Rechazar el pacto (+6 Oro)',
        apply(run) {
          run.player.gold += 6;
          return 'Recoges unas monedas caídas junto al atril (+6 Oro).';
        },
      },
    ],
  },
  forgotten_grimoire: {
    id: 'forgotten_grimoire',
    title: 'GRIMORIO OLVIDADO',
    description:
      'Entre raíces negras descansa un tomo aún tibio con páginas tácticas y ceniza rúnica.',
    choices: [
      {
        label: 'Arrancar 1 carta táctica (Sobre de 3 cartas especiales)',
        apply() {
          return {
            message: 'Abres el grimorio sellado y revelas 3 páginas tácticas.',
            openCardPack: {
              title: 'GRIMORIO OLVIDADO',
              subtitle: 'Elige 1 carta táctica o de campo para tu mazo.',
              rewardLine: 'Hallazgo en el mundo abierto',
              poolKey: 'watchtower',
              skipGoldBonus: 9,
            },
          };
        },
      },
      {
        label: 'Absorber su brasa (Bendición +1⚡ T1 y +1 Conoc.)',
        apply(run, meta) {
          run.campfireBlessing = 'ember_spark';
          meta.knowledge += 1;
          return 'Absorbes la ceniza rúnica: +1⚡ en el Turno 1 de tu próximo duelo y +1 Conocimiento.';
        },
      },
    ],
  },
};

export const WORLD_EVENT_IDS = Object.keys(WORLD_EVENTS);

export function resolveEventChoiceDetailed(eventId, choiceIndex, run, meta, ctx = {}) {
  const event = WORLD_EVENTS[eventId];
  if (!event) return { message: 'El lugar queda en silencio.', openCardPack: null };
  const choice = event.choices[choiceIndex] || event.choices[0];
  const raw = choice.apply(run, meta, ctx);
  if (typeof raw === 'string') {
    return { message: raw, openCardPack: null };
  }
  return {
    message: raw?.message || '',
    openCardPack: raw?.openCardPack || null,
  };
}

export function resolveEventChoice(eventId, choiceIndex, run, meta, ctx = {}) {
  return resolveEventChoiceDetailed(eventId, choiceIndex, run, meta, ctx).message;
}
