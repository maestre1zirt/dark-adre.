export const INNKEEPER_PORTRAIT = 'assets/portrait-innkeeper.jpg';
export const INNKEEPER_NAME = 'Varek, el Tabernero';

export function getInnkeeperIntroLines({ heroName, classTitle, gender = 'female' }) {
  const safeName = heroName || (gender === 'male' ? 'forastero' : 'forastera');
  const preparedWord = gender === 'male' ? 'listo' : 'lista';
  const deadWord = gender === 'male' ? 'muerto' : 'muerta';

  return [
    `«Así que otro alma busca refugio en El Último Rescoldo... Siéntate, ${safeName}. Afuera no hay misericordia ni canciones de gesta: esto es Dark Adre.»`,
    '«Estas tierras murieron hace inviernos. El valle entero está maldito por la ceniza y las Ruinas del Norte escupen bestias, bandidos y espectros hambrientos.»',
    `«Aquí nadie te regalará gloria. Cuando cae la noche a las 20:00, la niebla ciega el sendero y las criaturas golpean para matar. Este mundo es oscuro, crudo y no es para cualquiera.»`,
    `«Si de verdad estás ${preparedWord} como ${classTitle}, cuida tu Energía, descansa junto a las hogueras y confía en tu acero y tu Suerte... o acabarás ${deadWord} antes del décimo alba.»`,
  ];
}
