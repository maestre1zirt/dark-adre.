import { addItem } from '../engine/state.js';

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
};

export function resolveEventChoice(eventId, choiceIndex, run, meta) {
  const event = WORLD_EVENTS[eventId];
  if (!event) return 'El lugar queda en silencio.';
  const choice = event.choices[choiceIndex] || event.choices[0];
  return choice.apply(run, meta);
}
