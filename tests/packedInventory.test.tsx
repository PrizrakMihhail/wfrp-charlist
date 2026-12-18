import {it,expect,vi} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {InventoryList} from '../src/InventoryList'
import {reorderItems} from '../src/ItemGrip'
import {loadStatus} from '../src/model'
import {exampleFourth} from './fixtures'

it('группирует вещи под надетым контейнером и сортирует их независимо от остальных',()=>{
  const c=exampleFourth()
  const item={notes:'',weight:1,quantity:1}
  c.items=[
    {...item,name:'Свеча',packedIn:'bag'},
    {...item,name:'Клинок'},
    {...item,name:'Рюкзак',bagId:'bag',capacity:1,equipped:true},
    {...item,name:'Мел',packedIn:'bag'},
    {...item,name:'Плащ',equipped:true}
  ]
  c.coinBag='bag'
  const render=()=>renderToStaticMarkup(<InventoryList c={c} save={()=>{}} edit={()=>{}}/>)
  const names=()=>[...render().matchAll(/<b>([^<]+)<\/b>/g)].map(m=>m[1])
  expect(names()).toEqual(['Рюкзак','Свеча','Мел','Плащ','Клинок'])
  expect(render()).toContain('Кошелёк')
  expect(render()).toContain('Переполнено')
  expect(render()).toContain('Свернуть содержимое · Рюкзак')
  vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='inventory.collapsed.'+c.id?'["bag"]':null})
  try {
    expect(names()).toEqual(['Рюкзак','Плащ','Клинок'])
    expect(render()).not.toContain('Кошелёк')
    expect(render()).toContain('Развернуть содержимое · Рюкзак')
    expect(render()).toContain('Переполнено')
  } finally {vi.unstubAllGlobals()}
  const rows=loadStatus(c).rows
  expect(reorderItems(c.items,0,1,rows)).toBe(c.items)
  c.items=reorderItems(c.items,3,0,rows)
  c.items=reorderItems(c.items,2,4,loadStatus(c).rows)
  expect(names()).toEqual(['Плащ','Рюкзак','Мел','Свеча','Клинок'])
  c.items[4].broken=true
  expect(names()).toHaveLength(5)
  expect(render()).not.toContain('pack-contents')
})
