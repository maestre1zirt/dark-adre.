export const CLASSES = {
  berserker: {
    id: 'berserker',
    name: 'Berserker',
    subtitle: 'Furia Indomable',
    portrait: 'assets/portrait-berserker.jpg',
    baseStats: {
      maxHp: 48,
      maxShield: 4,
      attack: 10,
      armor: 0,
      crit: 15,
    },
    perLevel: {
      maxHp: 4,
      maxShield: 0,
      attack: 1,
      armor: 0,
      crit: 0,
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
    name: 'Pícara',
    subtitle: 'Sombra Letal',
    portrait: 'assets/portrait-rogue.jpg',
    baseStats: {
      maxHp: 38,
      maxShield: 3,
      attack: 11,
      armor: 1,
      crit: 30,
    },
    perLevel: {
      maxHp: 3,
      maxShield: 0,
      attack: 1,
      armor: 0,
      crit: 2,
    },
    skill: {
      id: 'shadow_strike',
      name: 'Golpe Sombrío',
      description: 'Ataque preciso con +35% crítico; reduces 60% del próximo contraataque enemigo.',
    },
    quote: '«Quien parpadea en la oscuridad ya ha perdido su bolsa y su vida.»',
  },
  guardian: {
    id: 'guardian',
    name: 'Guardiana',
    subtitle: 'Bastión de Ceniza',
    portrait: 'assets/portrait-guardian.jpg',
    baseStats: {
      maxHp: 44,
      maxShield: 7,
      attack: 8,
      armor: 2,
      crit: 10,
    },
    perLevel: {
      maxHp: 4,
      maxShield: 1,
      attack: 0,
      armor: 0,
      crit: 0,
    },
    skill: {
      id: 'aegis',
      name: 'Égida',
      description: 'Restaura tu escudo al máximo +4 extra y devuelve 50% del daño recibido este turno.',
    },
    quote: '«Mi escudo resistirá hasta que el último rescoldo se apague.»',
  },
};

export const CLASS_ORDER = ['berserker', 'rogue', 'guardian'];
