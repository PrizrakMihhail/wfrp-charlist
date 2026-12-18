import { expect,it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { TalentCard,talentInfo } from '../src/TalentList'
import talents from '../src/data/4e/talents.json'
import rules from '../src/data/4e/talent-rules.json'
import random from '../src/data/4e/random-talents.json'
import {learnableTalents} from '../src/talentEffects'
import {choices,talentMax} from '../src/experience'
import {exampleFourth} from './fixtures'

it('находит локальные правила каждого таланта и специализации',()=>{
  expect(talents).toHaveLength(202)
  expect(new Set(talents.map(t=>String(t.id)))).toEqual(new Set(Object.keys(rules)))
  for(const t of talents){
    const info=talentInfo(t.name)!
    expect(info.id).toBe(t.id)
    expect(info.description.trim().length).toBeGreaterThan(10)
    expect(info.description).not.toMatch(/<[^>]+>/)
  }
  expect(talentInfo('Обостренное восприятие (зрение)')?.name).toContain('чувство')
})
it('отличает таланты основной книги 4e от дополнений и таблицы создания',()=>{
  const core=learnableTalents.filter(t=>t.book==='Книга правил')
  expect(core).toHaveLength(167)
  expect(core.every(t=>t.page&&t.page>=132&&t.page<=147)).toBe(true)
  expect(learnableTalents.filter(t=>!t.page)).toHaveLength(34)
  expect(random.every(name=>(talentInfo(name)?.page??0)>=132)).toBe(true)
  const entry={name:'Случайный талант',notes:''}
  const table=renderToStaticMarkup(<TalentCard fourth entry={entry} close={()=>{}}/>)
  expect(table).toContain('стр. 36')
  expect(table).not.toMatch(/Максимум|Уровень/)
  expect(choices(exampleFourth(),'talent').map(t=>t.name)).not.toContain(entry.name)
})
it('берёт максимумы и проверки из справочника 4e даже при совпадении названий с 2e',()=>{
  const c=exampleFourth()
  c.stats.dex!.base=53
  c.stats.ag!.base=24
  expect(talentInfo('Снайпер')).toMatchObject({page:143,max:'1',checks:'Стрельба (на дальнюю и предельную дистанции)'})
  expect(talentMax(c,'Стрелковая подготовка')).toBe(5)
  expect(talentMax(c,'Рунная магия (защита)')).toBe(6)
  expect(talentInfo('Сокрушительный удар')?.checks).toMatch(/^Сила /)
  const card=(fourth:boolean)=>renderToStaticMarkup(<TalentCard fourth={fourth} entry={{name:'Меткость',notes:''}} close={()=>{}}/>)
  expect(card(true)).toContain('Книга правил, стр. 139')
  expect(card(false)).not.toContain('Книга правил')
})
it('показывает предел магии Хаоса и сохраняет личные заметки старого листа',()=>{
  const card=(notes:string)=>renderToStaticMarkup(<TalentCard fourth entry={{name:'Магия Хаоса (Тзинч)',notes}} close={()=>{}}/>)
  const old=card('Таланты · Максимум — Нет')
  expect(old).toContain('число заклинаний выбранной школы')
  expect(old).not.toMatch(/без ограничения|Максимум — Нет/)
  expect(card('Договор с демоном')).toContain('Договор с демоном')
})
it('разделяет правила, проверки и личные заметки',()=>{
  const entry={name:'Абсолютный слух',notes:'Моя запись',rank:2}
  const card=(trait=false)=>renderToStaticMarkup(<TalentCard fourth entry={{...entry,trait}} close={()=>{}}/>)
  expect(card()).toContain('Артистизм')
  expect(card()).toContain('Моя запись')
  expect(card(true)).not.toContain('Артистизм')
  expect(card(true)).toContain('Моя запись')
  expect(renderToStaticMarkup(<TalentCard fourth entry={{name:talents.find(t=>t.id===35)!.name,notes:''}} close={()=>{}}/>)).toContain('<table>')
})
