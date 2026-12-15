import { charSchema, createCharacter, statKeys, type Character, type Skill } from './model'
import skills from './data/skills.json'

export const catalogue = skills as Omit<Skill, 'level'>[]
export const statNames = {
  ws: ['ББ', 'Ближний бой'], bs: ['ДБ', 'Дальний бой'], s: ['С', 'Сила'],
  t: ['В', 'Выносливость'], ag: ['Л', 'Ловкость'], int: ['Инт', 'Интеллект'],
  wp: ['СВ', 'Сила воли'], fel: ['Общ', 'Общительность'],
}
export const zones = {
  head: 'Голова', body: 'Туловище', leftArm: 'Левая рука', rightArm: 'Правая рука',
  leftLeg: 'Левая нога', rightLeg: 'Правая нога',
}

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

export function download(c: Character, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = (c.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'WFRP') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
