import { type Character, type Skill } from './model'
import { statNames } from './library'
import careers from './data/4e/careers.json'
import levels from './data/4e/levels.json'
import skills from './data/4e/skills.json'
import peoples from './data/4e/peoples.json'
import tables from './data/4e/tables.json'

export function careerRoll(race: string, value: number) {
  const tableId = peoples.find(p => p.name === race)?.table
  const table = tables.find(t => t.id === tableId)
  const ids = table?.ranges.filter(([from,to]) => from <= value && value <= to).map(r => r[2]) ?? []
  return careers.filter(job => ids.includes(job.id))
}

// Specialisations sometimes list several alternatives inside parentheses.
export const splitSkills = (text: string) => text.split(/, (?![^()]*\))/)

export const names4 = { ...statNames, bs: ['ДБ', 'Дистанционный бой'], i: ['И', 'Инициатива'],
  ag: ['Пр', 'Проворство'], dex: ['Л', 'Ловкость'], fel: ['Х', 'Харизма'] }
export const labels2 = { ...names4, ...statNames }
export const catalogue4 = skills.map(({ name, stat, basic }) => ({ name, stat, basic })) as Omit<Skill, 'level'>[]
export function careerInfo(id: number) {
  const level = levels.find(l => l.id === id)
  const career = careers.find(c => c.id === level?.career)
  return { career, level }
}

export function careerSkills(c: Character) {
  const { level } = careerInfo(c.fourth?.levelId ?? 0)
  if (!level) return []
  // Alternative ranks are mutually exclusive. Prefer the branch actually taken.
  const path = new Map<number,typeof level>()
  const options = levels.filter(l=>l.career===level.career && l.tier<=level.tier)
  for(const l of options) if(!path.has(l.tier)||l.book==='Книга правил') path.set(l.tier,l)
  for(const entry of c.xpLog??[]) if(entry.transition){
    for(const id of [entry.transition.from,entry.transition.to]){
      const chosen=options.find(l=>l.id===id)
      if(chosen) path.set(chosen.tier,chosen)
    }
  }
  path.set(level.tier,level)
  return [...path.values()].flatMap(l=>splitSkills(l.skills))
}
