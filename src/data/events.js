import { addItem } from '../engine/state.js';
import { advanceCorruption, purifyCorruption } from '../engine/corruption.js';

export const WORLD_EVENTS = {
  blood_altar: {
    id: 'blood_altar',
    title: 'ALTAR DE CENIZA',
    description:
      'Un altar cubierto de hollín aún guarda brasas rojas. Puedes ofrecer tu sangre por poder o purificar el ambiente.',
    choices: [
      {
        label: 'Ofrecer sangre (-6 HP, +12 Oro, +1 Conoc.)',
        apply(run, meta) {
          run.player.hp = Math.max(1, run.player.hp - 6);
          run.player.gold += 12;
          meta.knowledge += 1;
          return 'Sangras sobre la piedra: obtienes +12 Oro y +1 Conocimiento.';
        },
      },
      {
        label: 'Avivar brasas (+5 pasos en el Reloj)',
        apply(run) {
          const pur = purifyCorruption(run.corruption, 5);
          run.corruption = pur.state;
          return `El humo sagrado despeja la niebla (+${pur.stepsRestored} pasos).`;
        },
      },
    ],
  },
  fallen_corpse: {
    id: 'fallen_corpse',
    title: 'CADÁVER DE EXPLORADOR',
    description:
      'Un viajero yace rígido junto al camino, aferrado a su morral y a un reloj detenido.',
    choices: [
      {
        label: 'Saquear morral (+10 Oro, Frasco de incienso)',
        apply(run) {
          run.player.gold += 10;
          const added = addItem(run.player, 'incense_flask');
          const adv = advanceCorruption(run.corruption, 1);
          run.corruption = adv.state;
          return `Recoges +10 Oro${added.added ? ' y un Frasco de incienso' : ' (pociones llenas)'}. La niebla te roza (-1 paso).`;
        },
      },
      {
        label: 'Dar sepultura (+1 Conoc., +3 pasos)',
        apply(run, meta) {
          meta.knowledge += 1;
          const pur = purifyCorruption(run.corruption, 3);
          run.corruption = pur.state;
          return `Honras sus restos: +1 Conocimiento y +${pur.stepsRestored} pasos en tu reloj.`;
        },
      },
    ],
  },
  dark_spring: {
    id: 'dark_spring',
    title: 'MANANTIAL TURBIO',
    description:
      'Agua gris brota entre raíces retorcidas. Puede cerrar heridas, pero la niebla se adhiere a ella.',
    choices: [
      {
        label: 'Beber del manantial (+14 HP, -3 pasos)',
        apply(run) {
          const healed = Math.min(run.player.maxHp - run.player.hp, 14);
          run.player.hp += healed;
          const adv = advanceCorruption(run.corruption, 3);
          run.corruption = adv.state;
          return `Bebes el agua fría (+${healed} HP), pero la corrupción avanza (-3 pasos).`;
        },
      },
      {
        label: 'Lavar tu rostro (+4 pasos, +3 HP)',
        apply(run) {
          const healed = Math.min(run.player.maxHp - run.player.hp, 3);
          run.player.hp += healed;
          const pur = purifyCorruption(run.corruption, 4);
          run.corruption = pur.state;
          return `Refrescas tu mente: +${healed} HP y +${pur.stepsRestored} pasos.`;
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
