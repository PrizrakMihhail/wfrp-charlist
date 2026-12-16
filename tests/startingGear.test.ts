import {it,expect} from 'vitest'
import levels from '../src/data/4e/levels.json'
import {collectGear,startingSets,portion} from '../src/startingGear'
import {charSchema} from '../src/model'
import {exampleFourth} from '../src/fourth'

it('собирает оба набора для каждой стартовой ступени',()=>{
  const c=exampleFourth()
  for(const level of levels.filter(t=>t.tier===1)){
    const sets=startingSets(level.id)
    expect(sets[0].rows.length).toBeGreaterThan(0)
    expect(sets[1].title).toContain(level.name)
    const data=new FormData()
    const rows=sets.flatMap(t=>t.rows)
    for(const row of rows){
      const option=row.options[0]
      data.set(row.key,row.custom?'Повар':option)
      data.set(row.key+'-qty','6')
      expect(option).not.toBe('большой')
    }
    const gaps:string[]=[]
    const items=collectGear(level.id,data,gaps)
    expect(gaps).toEqual([])
    expect(items.length).toBe(rows.length)
    expect(items.some(t=>t.name==='Кинжал'&&t.category==='melee')).toBe(true)
    charSchema.parse({...c,items})
  }
})
it('различает альтернативные ступени и использует первую при выборе старшей',()=>{
  expect(startingSets(540)[1].title).toContain('Диакон Ранальда')
  expect(startingSets(92)).toEqual(startingSets(89))
  expect(startingSets(0)).toEqual([])
})
it('обрабатывает варианты и количества без добавления обеих альтернатив',()=>{
  const data=new FormData()
  const row=startingSets(61)[1].rows.find(r=>r.options.includes('Маска'))!
  const gaps:string[]=[]
  collectGear(61,data,gaps)
  expect(gaps.some(t=>t.includes('Маска'))).toBe(true)
  data.set(row.key,'Маска')
  const items=collectGear(61,data,[])
  expect(items.filter(t=>t.name==='Маска')).toHaveLength(1)
  expect(items.some(t=>t.name==='Капюшон')).toBe(false)
  expect(portion('Спичка (1d10 шт.)').dice).toBe(1)
  expect(collectGear(293,data,[])).toContainEqual(expect.objectContaining({name:'Болт',quantity:10}))
})
