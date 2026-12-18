import {it,expect} from 'vitest'
import { exampleFourth } from './fixtures'
import {loadStatus,current,skillTarget,exportJSON,importJSON} from '../src/model'
import {assignBag,itemLoad,unpack} from '../src/load'
import {fromBook} from '../src/gear'
import {changeQuantity} from '../src/InventoryList'
import items from '../src/data/4e/items.json'

it('меняет количество в выбранной строке и снимает пустой контейнер',()=>{
  const c=exampleFourth()
  c.coinBag='bag'
  c.items=[
    {name:'Сумка',notes:'',weight:1,quantity:1,capacity:4,bagId:'bag',equipped:true},
    {name:'Запас',notes:'',weight:2,quantity:2,packedIn:'bag'},
  ]
  const next=changeQuantity(c,1,5)
  expect(next.items[1].packedIn).toBe('bag')
  expect(loadStatus(next).rows[1].raw).toBe(10)
  const empty=changeQuantity(next,0,0)
  expect(empty.items[0].equipped).toBe(false)
  expect(empty.coinBag).toBeUndefined()
  expect(empty.items[1].packedIn).toBeUndefined()
  expect(c.items[1].quantity).toBe(2)
  for(const n of [-1,1.2,NaN,1000000]) expect(()=>changeQuantity(c,1,n)).toThrow()
})

it('сбрасывает выбор боеприпасов только при исчерпании запаса',()=>{
  const c=exampleFourth()
  c.items=[{name:'Лук',notes:'',weight:1,quantity:1,ammoRef:'a'},
    {name:'Стрела',notes:'',weight:0,quantity:2,ammoId:'a'}]
  expect(changeQuantity(c,1,1).items[0].ammoRef).toBe('a')
  expect(changeQuantity(c,1,0).items[0].ammoRef).toBeUndefined()
})

function example(){
  const c=exampleFourth()
  c.gold=c.silver=c.copper=0
  c.talents=[]
  c.items=[]
  return c
}
const base={name:'Доспех',weight:2,quantity:1,notes:''}
it('уменьшает вес одной надетой вещи и учитывает свойства',()=>{
  const worn={...base,category:'armour' as const,equipped:true}
  expect(itemLoad(worn)).toBe(1)
  expect(itemLoad({...worn,quantity:3})).toBe(5)
  expect(itemLoad({...worn,features:'Облегчённый'})).toBe(0)
  expect(itemLoad({...worn,weight:0,features:'Громоздкий'})).toBe(1)
  expect(itemLoad({...worn,weight:0})).toBe(0)
  expect(itemLoad({...worn,category:'melee'})).toBe(2)
  expect(itemLoad({...worn,fixedWeight:true,features:'Облегчённый'})).toBe(2)
})
it('сохраняет упаковку в JSON и учитывает только излишек',()=>{
  const c=example()
  c.items=[{...fromBook(items.find(t=>t.name==='Рюкзак')!),equipped:true}]
  const packedIn=assignBag(c.items,'0')
  c.items.push({...base,quantity:3,packedIn})
  const restored=importJSON(exportJSON(c))
  expect(loadStatus(restored).total).toBe(3)
  expect(loadStatus(restored).rows[0]).toMatchObject({space:4,used:6})
  expect(loadStatus(unpack(restored,packedIn)).total).toBe(7)
  restored.items[0].broken=true
  expect(loadStatus(restored).total).toBe(7)
  restored.items.shift()
  expect(loadStatus(restored).total).toBe(6)
})
it('считает монеты и вместимость кошелька',()=>{
  const c=example()
  c.gold=199
  expect(loadStatus(c).total).toBe(0)
  c.silver=201
  expect(loadStatus(c).total).toBe(0)
  expect(loadStatus({...c,countCoinWeight:undefined}).total).toBe(0)
  c.countCoinWeight=true
  expect(loadStatus(c).total).toBe(2)
  c.items=[{...base,weight:0,capacity:1,bagId:'wallet'}]
  c.coinBag='wallet'
  expect(loadStatus(c).total).toBe(1)
  c.countCoinWeight=false
  const restored=importJSON(exportJSON(c))
  expect(loadStatus(restored).total).toBe(0)
  expect(loadStatus(restored).rows[0].used).toBe(0)
  restored.countCoinWeight=true
  expect(loadStatus(restored).total).toBe(1)
})
it('сохраняет индивидуальную норму монет и считает только полные группы',()=>{
  const c=example()
  c.coinsPerWeight=100
  c.countCoinWeight=true
  c.gold=99
  c.silver=100
  const copy=importJSON(exportJSON(c))
  expect(loadStatus(copy).coins).toBe(1)
  copy.copper=1
  expect(loadStatus(copy).coins).toBe(2)
  copy.countCoinWeight=false
  expect(loadStatus(copy).coins).toBe(0)
  expect(()=>importJSON(exportJSON({...copy,coinsPerWeight:0}))).toThrow()
})
it('пересчитывает скорость и проверки без изменения исходных параметров',()=>{
  const c=example()
  const {limit}=loadStatus(c)
  for(const [weight,tier,speed,agility] of [[limit,0,4,42],[limit*2,1,3,32],[limit*3,2,2,22],[limit*3+1,3,0,22],[0,0,4,42]]){
    c.items=[{...base,weight}]
    expect(loadStatus(c)).toMatchObject({tier,speed,agility})
    expect(current(c,'ag')).toBe(agility)
    expect(skillTarget(c,{name:'Атлетика',stat:'ag',level:5,basic:true})).toBe(agility+5)
    expect(c.movement).toBe(4)
  }
})
