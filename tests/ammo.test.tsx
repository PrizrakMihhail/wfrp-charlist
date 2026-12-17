import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {exampleFourth} from './fixtures'
import {exportJSON,importJSON,loadStatus} from '../src/model'
import {combinedFeatures,damageText,forgetAmmo,fromBook,gear,reachText,selectedAmmo,withAmmo} from '../src/gear'
import {PlayerSheet} from '../src/Player'
import {rangeBands} from '../src/Range'
import {ClassicSheet} from '../src/ClassicSheet'
import {ItemCard} from '../src/InventoryList'
import items from '../src/data/4e/items.json'

function example(){
  const c=exampleFourth()
  const common={weight:1,quantity:1,notes:''}
  c.items=[
    {...common,name:'Искра',category:'ranged',damage:'+6',reach:'60',features:'Точное, Залп (2)',equipped:true},
    {...common,name:'Кристалл',category:'ammo',damage:'+2',reach:'+10',features:'Точное, Залп (+1), Особая метка'},
    {...common,name:'Кристалл',category:'ammo',damage:'−1',reach:'×0,5',features:'Холод'},
  ]
  return c
}

it('учитывает Снайпера только при активном таланте и включённой автоматизации',()=>{
  const c=example()
  c.talents.push({name:'Снайпер',rank:1,active:true,notes:''})
  const mods=()=>rangeBands('50','Луки',c)?.map(row=>row.modifier)
  c.fourth!.autoTalents=false
  expect(mods()).toEqual([40,20,0,-10,-30])
  c.fourth!.autoTalents=true
  expect(mods()).toEqual([40,20,0,0,-15])
  c.talents[c.talents.length-1].active=false
  expect(mods()).toEqual([40,20,0,-10,-30])
})

it('связывает конкретный запас и сохраняет исходные поля без повторного начисления',()=>{
  const base=example()
  const c=withAmmo(base,0,'1')
  expect(base.items[1].ammoId).toBeUndefined()
  expect(loadStatus(c).total).toBe(loadStatus(base).total)
  expect(damageText(c,c.items[0])).toBe('+8')
  expect(reachText(c,c.items[0])).toBe('70')
  expect(combinedFeatures(c.items[0],selectedAmmo(c,c.items[0]))).toBe('Точное, Залп (3), Особая метка')
  const changed=withAmmo(c,0,'2')
  const saved=importJSON(exportJSON(changed))
  saved.items.reverse()
  const ranged=saved.items[2]
  expect(damageText(saved,ranged)).toBe('+5')
  expect(reachText(saved,ranged)).toBe('30')
  expect(ranged).toMatchObject(base.items[0])
  const cleared=withAmmo(saved,2,'')
  expect(damageText(cleared,cleared.items[2])).toBe('+6')
  expect(reachText(cleared,cleared.items[2])).toBe('60')
})

it('учитывает правку, недоступность и удаление запаса',()=>{
  const c=withAmmo(example(),0,'1')
  const [item,stack]=c.items
  stack.damage='-2'
  expect(damageText(c,item)).toBe('+4')
  stack.broken=true
  expect(selectedAmmo(c,item)).toBeUndefined()
  expect(()=>withAmmo(c,0,'1')).toThrow()
  stack.broken=false
  stack.quantity=0
  expect(damageText(c,item)).toBe('+6')
  expect(()=>withAmmo(c,0,'1')).toThrow()
  expect(forgetAmmo(c,stack.ammoId).items[0].ammoRef).toBeUndefined()
  c.items.splice(1,1)
  expect(selectedAmmo(c,item)).toBeUndefined()
})

it('переносит все игровые поправки из каталога, включая старые записи',()=>{
  const rows=items.filter(t=>t.source==='item-ammunition')
  expect(rows).toHaveLength(28)
  for(const row of rows){
    const stack=fromBook(row)
    expect(row.damage).toBeDefined()
    expect(row.reach).toBeDefined()
    expect(row.qualities).toBeDefined()
    expect(stack).toMatchObject({category:'ammo',damage:row.damage,reach:row.reach,features:row.qualities})
    expect(gear({...stack,category:'other',damage:undefined,reach:undefined,features:''})).toEqual(stack)
  }
})

it('показывает одинаковые итоги на обоих листах и в карточке',()=>{
  const c=withAmmo(example(),0,'1')
  const props={c,roll:()=>{},save:()=>{}}
  for(const view of [<ClassicSheet {...props}/>,<PlayerSheet {...props}/>,<ItemCard c={c} item={c.items[0]} close={()=>{}}/>]){
    const html=renderToStaticMarkup(view)
    expect(html).toContain('Кристалл × 1')
    if(view.type!==ItemCard) expect(html).toContain('Дистанции · Искра · 70 ярд.')
    expect(html).toContain('+8')
    expect(html).toContain('Залп (3)')
  }
})

it('вычисляет границы дистанций по таблице 4e с учётом ограничений',()=>{
  const limits=(s:string,type?:string)=>rangeBands(s,type)?.map(row=>row.limit)
  expect(limits('50')).toEqual(['5','25','50','100','150'])
  expect(limits('100 (мин. 20)')).toEqual([null,'50','100','200','300'])
  expect(limits('5','Ловчее')).toEqual(['0,5','2,5','5',null,null])
  expect(rangeBands('Разная')).toBeNull()
  const c=withAmmo(example(),0,'2')
  c.items[0].reach='РС×3'
  expect(reachText(c,c.items[0])).toBe('4,5')
})

it('учитывает игровые формулы характеристик и активные таланты один раз',()=>{
  const c=withAmmo(example(),0,'1')
  c.fourth!.autoTalents=true
  c.talents.push({name:'Точный выстрел',notes:'',rank:2,active:true})
  expect(damageText(c,c.items[0])).toBe('+10')
  c.items[0].damage='+РС+2'
  expect(damageText(c,c.items[0])).toBe('РС+6 (9)')
})
