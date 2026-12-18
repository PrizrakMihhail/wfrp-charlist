import {it,expect} from 'vitest'
import {reorderItems} from '../src/ItemGrip'
import {selectedAmmo} from '../src/gear'
import {exportJSON,importJSON,loadStatus} from '../src/model'
import {exampleFourth} from './fixtures'

it('перемещает внутри группы, не меняя экипировку и исходный список',()=>{
  const items=['А','Б','В','Г','Д'].map((name,i)=>({name,notes:'',weight:1,quantity:1,equipped:i%2===0}))
  const next=reorderItems(items,0,4)
  expect(next.map(t=>t.name)).toEqual(['В','Б','Д','Г','А'])
  expect(reorderItems(next,4,0)).toEqual(items)
  expect(reorderItems(items,3,1).map(t=>t.name)).toEqual(['А','Г','В','Б','Д'])
  expect(reorderItems(items,0,1)).toBe(items)
  expect(reorderItems(items,0,0)).toBe(items)
})

it('сохраняет порядок и связи с контейнером и оружием в JSON',()=>{
  const c=exampleFourth()
  const item={notes:'',weight:1,quantity:1}
  c.items=[
    {...item,name:'Сумка',bagId:'bag',capacity:4},
    {...item,name:'Лук',category:'ranged',ammoRef:'arrows',equipped:true},
    {...item,name:'Стрелы',category:'ammo',ammoId:'arrows',packedIn:'bag'}
  ]
  const next=importJSON(exportJSON({...c,items:reorderItems(c.items,2,0)}))
  expect(next.items.map(t=>t.name)).toEqual(['Стрелы','Лук','Сумка'])
  expect(selectedAmmo(next,next.items[1])).toBe(next.items[0])
  expect(loadStatus(next).rows[0].bag).toBe(2)
})
