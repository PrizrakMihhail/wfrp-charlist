import { charSchema, createCharacter, statKeys, createFourth, fourthKeys, recalc, type Character } from '../src/model'
import { catalogue } from '../src/library'
import { catalogue4 } from '../src/fourth'
import peoples from '../src/data/4e/peoples.json'

export function example(): Character {
  const c = createCharacter('Конрад Вольф', 'Человек', 'Охотник за головами')
  statKeys.forEach((key, index) => {
    c.stats[key] = { base: [36, 38, 31, 33, 37, 32, 34, 29][index], advances: [5, 10, 0, 5, 5, 0, 5, 0][index] }
  })
  const trained = ['Восприятие', 'Запугивание', 'Скрытность', 'Чтение следов', 'Обыск', 'Знание языка (рейкшпиль)']
  return charSchema.parse({
    ...c, age: '34', origin: 'Альтдорф, Рейкланд',
    appearance: 'Тёмные волосы, шрам над левой бровью. Потёртая шляпа с бордовым пером.',
    history: 'Бывший дорожный страж. Ушёл со службы, когда след пропавшего брата привёл его в Альтдорф.',
    notes: 'До рассвета встретиться с хозяином «Старой подковы». Узнать, кто заплатил за переправу.',
    wounds: 9, maxWounds: 12, fortune: 2, fate: 3, insanity: 1, xp: 1250, spentXP: 900,
    skills: trained.flatMap(name => {
      const match = catalogue.find(s => s.name === name)
      return match ? [{ ...match, level: name === 'Восприятие' ? 2 : 1 }] : []
    }),
    talents: ['Острый слух', 'Меткость', 'Уличная драка'].map(name => ({ name, notes: '' })),
    gold: 7, silver: 12, copper: 4, armour: { ...c.armour, body: 1, leftArm: 1, rightArm: 1 },
    items: [
      { name: 'Кожаная куртка', quantity: 1, weight: 50, notes: 'Надета' },
      { name: 'Фонарь', quantity: 1, weight: 20, notes: '' },
      { name: 'Дорожный паёк', quantity: 3, weight: 10, notes: '' },
    ],
  })
}

export function exampleFourth() {
  const c = createFourth('Конрад Вольф', peoples[0].name, 'Охотник за головами')
  fourthKeys.forEach((key, index) => {
    c.stats[key] = { base: [36, 38, 31, 33, 35, 37, 32, 32, 34, 29][index], advances: [5, 8, 0, 5, 0, 5, 0, 0, 5, 0][index] }
  })
  const profile = recalc({
    ...c, age: '34', origin: 'Альтдорф, Рейкланд', xp: 1250, spentXP: 900,
    fourth: { ...c.fourth!, levelId: 226, motivation: 'Справедливость', corruption: 1 },
    skills: ['Наблюдательность','Интуиция','Скрытность','Выслеживание','Стойкость','Атлетика']
      .map((name, i) => ({ ...catalogue4.find(s => s.name === name)!, level: i === 0 ? 10 : 5 })),
    talents: ['Тень','Меткость','Сильная спина'].map(name => ({ name, rank: 1, notes: '' })),
    gold: 7, silver: 12, copper: 4, items: [{name:'Верёвка (10 ярдов)', quantity:1, weight:1, notes:''}],
  }, true)
  return { ...profile, wounds: profile.maxWounds - 3, fortune: c.fortune - 1 }
}
