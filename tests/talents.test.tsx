import { expect,it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { TalentCard,talentInfo } from '../src/TalentList'
import talents from '../src/data/4e/talents.json'

it('находит локальные правила каждого таланта и специализации',()=>{
  expect(talents).toHaveLength(202)
  for(const t of talents){
    const info=talentInfo(t.name)!
    expect(info.id).toBe(t.id)
    expect(info.description.trim().length).toBeGreaterThan(10)
    expect(info.description).not.toMatch(/<[^>]+>/)
  }
  expect(talentInfo('Обостренное восприятие (зрение)')?.name).toContain('чувство')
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
