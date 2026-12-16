import {it,expect} from 'vitest'
import {allowed,defaults} from '../src/content'
import items from '../src/data/4e/items.json'
import careers from '../src/data/4e/careers.json'
import {startingSets} from '../src/startingGear'
import levels from '../src/data/4e/levels.json'

it('фильтрует устаревшие и домашние записи независимо',()=>{
  const legacy=careers.find(c=>c.name.includes('(неактуально)'))!
  const home=items.find(i=>i.book==='Домашнее правило')!
  expect(allowed(legacy,defaults)).toBe(false)
  expect(allowed(home,defaults)).toBe(false)
  expect(allowed(legacy,{...defaults,legacy:true})).toBe(true)
  expect(allowed(home,{...defaults,legacy:true})).toBe(false)
  expect(allowed(home,{...defaults,homebrew:true})).toBe(true)
  expect(allowed(legacy,{...defaults,homebrew:true})).toBe(false)
})
it('учитывает источник при выборе стартового имущества',()=>{
  const id=levels.find(l=>l.tier===1&&l.equipment.includes('Предмет (оружие ближнего боя на выбор)'))!.id
  const options=(homebrew:boolean)=>startingSets(id,{...defaults,homebrew}).flatMap(s=>s.rows.flatMap(r=>r.options))
  expect(options(true).length).toBeGreaterThan(options(false).length)
})
