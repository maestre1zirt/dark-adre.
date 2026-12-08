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
    },
    perLevel: {
      maxHp: 4,
      armor: 0,
      attack: 1,
      luck: 1,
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
      id: 'taunt',
      name: 'Provocar',
      description: 'Ataca y desata furia por 2 turnos: infliges +40% daño y recibes +25% daño.',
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
    },
    perLevel: {
      maxHp: 3,
      armor: 0,
      attack: 1,
      luck: 2,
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
      id: 'shadow_strike',
      name: 'Golpe Sombrío',
      description: 'Ataque preciso con +35% Suerte; reduces 60% del próximo contraataque enemigo.',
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
