export const INNKEEPER_PORTRAIT = 'assets/portrait-innkeeper.jpg';
export const INNKEEPER_NAME = 'Varek, el Tabernero';

export function getInnkeeperIntroLines({ heroName, classTitle, gender = 'female' }) {
  const safeName = heroName || (gender === 'male' ? 'forastero' : 'forastera');
  const preparedWord = gender === 'male' ? 'listo' : 'lista';

  return [
    `«Pasa y toma asiento en El Último Rescoldo, ${safeName}. Aquí dentro las espadas descansan y todo se decide sobre el tapete de cartas.»`,
    '«Esta taberna reúne duelistas de toda laya: desde novatos y apostadores locales hasta maestros veteranos y leyendas de la cima.»',
    '«Encontrarás mesas por rango, personajes y eventos entre rondas, además de la Tienda con sobres aleatorios por rareza y el Grimorio para afinar tu Mazo.»',
    `«Si estás ${preparedWord} como ${classTitle}, mide bien tu Energía y tus combos. Cuando quieras dejar registro de tus victorias, habla conmigo para guardar en mis 3 ranuras.»`,
  ];
}
