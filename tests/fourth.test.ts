import { expect, it } from 'vitest'
import { carryingCapacity, charSchema, corruptionLimit, createFourth, current, exportJSON, fourthKeys,
  health, importJSON, profileOf, recalc, resourceLimits, skillTarget, testResult4 } from '../src/model'
import { example } from './fixtures'
import { careerInfo, careerRoll, careerSkills, catalogue4, splitSkills } from '../src/fourth'
import { exampleFourth } from './fixtures'
import people from '../src/data/4e/peoples.json'
import careers from '../src/data/4e/careers.json'
import levels from '../src/data/4e/levels.json'
import tables from '../src/data/4e/tables.json'
import items from '../src/data/4e/items.json'
import magic from '../src/data/4e/magic.json'
import reference from '../src/data/4e/reference.json'
import talents from '../src/data/4e/talents.json'
import sample from '../docs/example-4e.json?raw'

it('восстанавливает все данные 4e с новым идентификатором', () => {
  for (const c of [exampleFourth(), importJSON(sample)]) {
    const data = exportJSON(c)
    expect(JSON.parse(data).format).toBe('wfrp-4e')
    const copy = importJSON(data)
    expect(copy.id).not.toBe(c.id)
    expect(copy).toEqual({ ...c, id: copy.id, updatedAt: copy.updatedAt })
    expect(careerInfo(copy.fourth!.levelId).career?.name).toBe(copy.career)
    expect(careerSkills(copy)).toContain('Атлетика')
    expect(() => importJSON(data.replace('wfrp-4e', 'wfrp-2e'))).toThrow(/Редакция/)
  }
})

it('не смешивает характеристики и навыки двух редакций', () => {
  const c = exampleFourth()
  const old = example()
  expect(() => importJSON(exportJSON(old).replace('wfrp-2e','wfrp-4e'))).toThrow()
  expect(charSchema.safeParse({ ...c, stats: old.stats }).success).toBe(false)
  expect(charSchema.safeParse({ ...old, skills: c.skills }).success).toBe(false)
  expect(charSchema.safeParse({ ...old, stats: c.stats }).success).toBe(false)
  expect(charSchema.safeParse({ ...c, fourth: { ...c.fourth, resolve: 100 } }).success).toBe(false)
})

it('строит профиль всех 56 вариантов происхождения по таблицам 4e', () => {
  expect(people).toHaveLength(56)
  for (const p of people) {
    const base = profileOf(p.name)!
    const c = createFourth('Анна', p.name)
    expect(c.fate + c.fourth!.resilience).toBe(base.extra + base.fate + base.resilience)
    expect(c.movement).toBe(base.movement)
    expect(c.wounds).toBe(c.maxWounds)
    for (const key of fourthKeys) {
      const roll = current(c,key) - base.base[key]
      expect(roll >= 2 && roll <= 20).toBe(true)
    }
    expect(tables.some(t => p.table === t.id)).toBe(true)
  }
})

it('учитывает размер, ранения, поправку к максимуму и рост выносливости', () => {
  const c = exampleFourth()
  expect(health(c)).toBe(12)
  expect(health({ ...c, race:'Полурослики' })).toBe(9)
  expect(health({ ...c, race:'Огры' })).toBe(24)
  c.talents = [{ name:'Здоровяк', rank:2, notes:'' }]
  c.stats.t.advances += 2
  c.fourth!.woundAdjustment = -1
  expect(recalc(c)).toMatchObject({ maxWounds:21, wounds:18 })
})

it('не приписывает черте бонус одноимённого таланта', () => {
  const c = exampleFourth()
  c.talents = [{ name:'Здоровяк', rank:1, notes:'', trait:true }]
  expect(health(importJSON(exportJSON(c)))).toBe(12)
})

it('применяет уровни талантов к пределам ресурсов и снимает бонус при удалении', () => {
  const c = exampleFourth()
  c.talents = ['Фортуна','Твёрдость духа','Духовная чистота','Бугай','Сильная спина'].map(name => ({ name, notes:'', rank:2 }))
  expect(resourceLimits(c)).toEqual({ fortune:c.fate+2, resolve:c.fourth!.resilience+2 })
  expect(carryingCapacity(c)).toBe(12)
  expect(corruptionLimit(c)).toBe(8)
  c.fortune = c.fate + 2
  c.fourth!.resolve = c.fourth!.resilience + 2
  expect(charSchema.safeParse(c).success).toBe(true)
  const removed = recalc({ ...c, talents:[] })
  expect(removed.fortune).toBe(c.fate)
  expect(removed.fourth!.resolve).toBe(c.fourth!.resilience)
})

it('различает неизученные базовые и профессиональные навыки и прибавляет повышения', () => {
  const c = exampleFourth()
  const basic = { ...catalogue4.find(s => s.basic)!, level:0 }
  const pro = { ...catalogue4.find(s => !s.basic)!, level:0 }
  expect(skillTarget(c,basic)).toBe(current(c,basic.stat))
  expect(skillTarget(c,pro)).toBeNull()
  expect(skillTarget(c,{ ...pro, level:7 })).toBe(current(c,pro.stat)+7)
})

it('считает уровни успеха и предельные результаты к100', () => {
  expect(testResult4(55,23)).toEqual({pass:true,levels:3})
  expect(testResult4(31,39)).toEqual({pass:false,levels:0})
  expect(testResult4(40,100)).toEqual({pass:false,levels:-6})
  expect(testResult4(0,5)).toEqual({pass:true,levels:1})
  expect(testResult4(105,96)).toEqual({pass:false,levels:-1})
})

it('сохраняет связи таблиц карьер и исходные неоднозначности', () => {
  expect(tables).toHaveLength(42)
  expect(careers).toHaveLength(144)
  expect(levels).toHaveLength(597)
  const ids = new Set(careers.map(c => c.id))
  for (const job of careers) expect(levels.some(l => l.career === job.id && l.tier === 1)).toBe(true)
  for (const l of levels) expect(ids.has(l.career)).toBe(true)
  for (const t of tables) for (const [from,to,id] of t.ranges)
    expect(ids.has(id) && from >= 1 && from <= to && to <= 100).toBe(true)
  expect(careerRoll(people[0].name,1)[0].name).toBe('Агитатор')
  const halfling = people.find(p => p.table === 2)!
  expect(careerRoll(halfling.name,70)).toHaveLength(2)
  expect(careerRoll(halfling.name,71)).toEqual([])
})

it('находит навыки всех народов и ступеней с учётом специализаций', () => {
  const names = new Set(catalogue4.map(s => s.name))
  const all = [...people,...levels].flatMap(p => splitSkills(p.skills))
  expect(all.filter(s => !names.has(s.split(' (')[0]))).toEqual([])
  expect(all.every(s => s.length <= 120)).toBe(true)
  expect(catalogue4.every(s => fourthKeys.includes(s.stat))).toBe(true)
})

it('проверяет уникальность записей по типу и ID источника', () => {
  for (const list of [items,magic,reference,people,careers,talents,tables,levels]) {
    expect(new Set(list.map(e => ('source' in e ? e.source : '') + '/' + e.id)).size).toBe(list.length)
    expect(list.every(e => e.name && e.name.length <= 120)).toBe(true)
  }
})
