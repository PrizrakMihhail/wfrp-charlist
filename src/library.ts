import { type Character, type Skill } from './model'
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

export function download(c: Character, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = (c.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'WFRP') + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
