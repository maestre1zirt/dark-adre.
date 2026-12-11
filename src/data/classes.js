export const CLASSES = {
  berserker: {
    id: 'berserker',
    name: 'Berserker',
    subtitle: 'Furia Indomable',
    baseStats: {
      maxHp: 52,
      armor: 2,
      attack: 11,
      luck: 15,
      adaptation: 0,
    },
    variants: {
      female: {
        label: 'Mujer',
        classTitle: 'Berserker',
        portrait: 'assets/portrait-berserker.jpg',
        defaultName: 'Freya',
        exhaustedLabel: 'Agotada',
      },
      male: {
        label: 'Hombre',
        classTitle: 'Berserker',
        portrait: 'assets/portrait-berserker-m.jpg',
        defaultName: 'Torin',
        exhaustedLabel: 'Agotado',
      },
    },
    skill: {
      id: 'rend_fury',
      name: 'Tajo Desgarrador',
      cost: 1,
      description: '1.1× daño, aplica Sangrado (3T), activa Furia (2T: +30% ATQ / +20% recibido) y -1 Postura.',
    },
    finisher: {
      id: 'brutal_execute',
      name: 'Ejecución Brutal',
      cost: 2,
      description: '1.85× daño (2.4× si Sangra o está Quebrado), ignora 50% ARM y -2 Postura.',
    },
    quote: '«El acero y la sangre deciden quién sigue en pie al alba.»',
  },
  rogue: {
    id: 'rogue',
    name: 'Pícaro / Pícara',
    subtitle: 'Sombra Letal',
    baseStats: {
      maxHp: 40,
      armor: 1,
      attack: 11,
      luck: 30,
      adaptation: 0,
    },
    variants: {
      female: {
        label: 'Mujer',
        classTitle: 'Pícara',
        portrait: 'assets/portrait-rogue.jpg',
        defaultName: 'Vespera',
        exhaustedLabel: 'Agotada',
      },
      male: {
        label: 'Hombre',
        classTitle: 'Pícaro',
        portrait: 'assets/portrait-rogue-m.jpg',
        defaultName: 'Kael',
        exhaustedLabel: 'Agotado',
      },
    },
    skill: {
      id: 'venom_step',
      name: 'Paso Venenoso',
      cost: 1,
      description: '1.0× daño (+15% prec.), aplica Veneno (3T) + Vulnerable (2T: +30% daño) y Evasión 60%.',
    },
    finisher: {
      id: 'shadow_assassinate',
      name: 'Asesinar',
      cost: 2,
      description: '1.55× daño (+45% Suerte; +40% extra si Envenenado, Vulnerable o Quebrado) y -2 Postura.',
    },
    quote: '«Quien parpadea en la oscuridad ya ha perdido su bolsa y su vida.»',
  },
};

export const CLASS_ORDER = ['berserker', 'rogue'];

export function getClassVariant(classId, gender = 'female') {
  const cls = CLASSES[classId] || CLASSES.berserker;
  return cls.variants[gender] || cls.variants.female;
}

export function getHeroPortrait(classId, gender = 'female') {
  return getClassVariant(classId, gender).portrait;
}

export function getDefaultHeroName(classId, gender = 'female') {
  return getClassVariant(classId, gender).defaultName;
}
