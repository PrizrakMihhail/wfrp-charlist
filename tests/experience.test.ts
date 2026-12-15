import { expect, it } from 'vitest'
import { exampleFourth } from '../src/fourth'
import { example } from '../src/library'
import { advance, choices, journal, price, record, type Entry } from '../src/experience'
import { charSchema, exportJSON, importJSON } from '../src/model'

const award:Entry = { kind:'income', amount:100, comment:'Первая сессия', title:'Получение опыта', date:'2026-12-15' }

it('учитывает каждую ценовую ступень и удвоение',()=>{
  expect(price('skill',0,9,'career')).toBe(110)
  expect(price('stat',4,2,'outside')).toBe(110)
  expect(price('stat',4,2,'training')).toBe(55)
  expect(price('skill',69,2,'career')).toBe(820)
  expect(price('talent',1,2,'career')).toBe(500)
  expect(()=>price('talent',0,1,'outside')).toThrow()
})

it('сохраняет начальные суммы и исправления в обеих редакциях',()=>{
  for (const c of [exampleFourth(),example()]) {
    const next = record(c,award)
    expect(next.xp).toBe(c.xp+100)
    expect(next.spentXP).toBe(c.spentXP)
    const edited = record(next,{...award,amount:50,comment:'Исправлено'},2)
    expect(edited.xp).toBe(c.xp+50)
    expect(journal(importJSON(exportJSON(edited)))).toEqual(journal(edited))
    expect(()=>record(edited,{...award,amount:0},0)).toThrow()
    expect(charSchema.safeParse({...edited,xp:edited.xp+1}).success).toBe(false)
  }
})

it('предлагает прежние навыки, но только текущие таланты',()=>{
  const c = exampleFourth()
  const available = (kind:'skill'|'talent')=>choices(c,kind).filter(x=>x.career).map(x=>x.name)
  expect(available('skill')).toContain('Выживание')
  expect(available('skill')).toContain('Атлетика')
  expect(available('talent')).toContain('Меткость')
  expect(available('talent')).not.toContain('Тень')
})

it('повышает навык и списывает опыт одной операцией',()=>{
  const c = exampleFourth()
  const skill = choices(c,'skill').find(x=>x.name==='Атлетика')!
  const next = advance(c,'skill',skill,2,'career','')
  expect(next.skills.find(s=>s.name===skill.name)?.level).toBe(7)
  expect(next.spentXP).toBe(c.spentXP+30)
  expect(journal(next).at(-1)?.amount).toBe(30)
  expect(()=>advance(c,'skill',skill,40,'career','')).toThrow()
  expect(c.xpLog).toBeUndefined()
})

it('учитывает бесплатные повышения и предел таланта',()=>{
  const c = exampleFourth()
  const hardy = choices(c,'talent').find(x=>x.name==='Здоровяк')!
  expect(()=>advance(c,'talent',hardy,4,'training','')).toThrow(/максимум/)
  const next = advance(c,'talent',hardy,1,'bonus','Дар')
  expect(next.maxWounds).toBe(c.maxWounds+3)
  expect(next.spentXP).toBe(c.spentXP)
  expect(journal(next).at(-1)).toMatchObject({kind:'bonus',amount:0,comment:'Дар'})
  expect(importJSON(exportJSON(next)).talents.at(-1)?.rank).toBe(1)
})

it('считает внешние характеристики и добавляет новый навык',()=>{
  const c = exampleFourth()
  const stat = choices(c,'stat').find(x=>!x.career)!
  const next = advance(c,'stat',stat,1,'outside','')
  expect(next.stats[stat.key!]!.advances).toBe(stat.level+1)
  expect(next.spentXP-c.spentXP).toBe(price('stat',stat.level,1,'career')*2)
  const skill = choices(next,'skill').find(x=>x.name==='Знание')!
  const withSkill = advance(next,'skill',skill,3,'bonus','','Знание (Мидденхайм)')
  expect(withSkill.skills.at(-1)).toMatchObject({level:3,name:'Знание (Мидденхайм)'})
  expect(charSchema.safeParse(withSkill).success).toBe(true)
})
