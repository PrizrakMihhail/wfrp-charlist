import {initialValue,ranks} from './talentEffects'
import type { Character } from './model'
type Item=Character['items'][number]
export const defaultCoinRate=200
const round=(n:number)=>Number(n.toFixed(6))

// Old catalogue entries have capacity in the feature line only.
export function capacity(t:Item){
  return t.capacity??Number(t.features?.match(/Вместимость\s+(\d+)/i)?.[1]??0)
}
export function bagSpace(t:Item){
  return t.broken||t.packedIn?0:capacity(t)*t.quantity
}
export function itemLoad(t:Item){
  if(t.fixedWeight) return round(t.weight*t.quantity)
  const traits=(t.features??'').toLowerCase().replaceAll('ё','е').split(/[,;·\n]/).map(s=>s.trim())
  const bulky=traits.includes('громоздкий')
  const unit=Math.max(0,t.weight+Number(bulky)-Number(traits.includes('облегченный')))
  const wearable=t.category!=='melee'&&t.category!=='ranged'&&
    (!capacity(t)||/^(рюкзак|наплечная сумка|кошель)$/i.test(t.name)||t.category==='armour')
  const worn=t.equipped&&t.quantity>0&&wearable
  return round(worn?(t.quantity-1)*unit+Math.max(bulky?1:0,unit-1):unit*t.quantity)
}

export function calculateLoad(c:Character,limit:number){
  const bags=new Map<string,number>()
  const rows=c.items.map((t,i)=>{
    const space=c.fourth?bagSpace(t):0
    if(space&&t.bagId) bags.set(t.bagId,i)
    const raw=c.fourth?itemLoad(t):round(t.weight*t.quantity)
    return {raw,net:raw,space,used:0,bag:-1}
  })
  function pack(id:string|undefined,amount:number){
    const bag=id?bags.get(id):undefined
    if(bag===undefined) return {net:amount,bag:-1}
    const row=rows[bag]
    const saved=Math.min(amount,Math.max(0,row.space-row.used))
    row.used=round(row.used+amount)
    return {net:round(amount-saved),bag}
  }
  c.items.forEach((t,i)=>{
    if(!t.equipped&&t.packedIn) Object.assign(rows[i],pack(t.packedIn,rows[i].raw))
  })
  const rate=c.coinsPerWeight??defaultCoinRate
  const coins=c.fourth&&c.countCoinWeight!==false?Math.floor((c.gold+c.silver+c.copper)/rate):0
  const money=pack(c.coinBag,coins)
  const total=round(rows.reduce((sum,row)=>sum+row.net,money.net))
  const tier=!c.fourth||total<=limit?0:total<=2*limit?1:total<=3*limit?2:3
  const movement=c.movement+Number(ranks(c,26)>0)
  const speed=tier===3?0:Math.min(movement,Math.max(4-tier,movement-tier))
  const run=speed?(speed+Number(ranks(c,9)>0))*4:0
  const ag=initialValue(c,'ag')+c.stats.ag.advances
  const agility=tier===0?ag:tier===1?Math.max(0,ag-10):Math.min(ag,Math.max(10,ag-20))
  const fatigue=Math.min(2,tier)
  const warning=tier?'Перегрузка · '+(tier===3?'движение невозможно':'скорость '+speed)+' · проворство '+agility+
    ' · походная усталость +'+fatigue+' в конце дня. При усталости по другим причинам добавьте ещё 1.':''
  return {rows,rate,coins,money,total,limit,tier,speed,run,agility,fatigue,warning}
}

// IDs stay with the container even when inventory order changes.
export function assignBag(items:Item[],value:string){
  if(value==='') return undefined
  const index=Number(value)
  const bag=items[index]
  if(!bag||!bagSpace(bag)) throw new Error('Контейнер недоступен.')
  if(!bag.bagId) items[index]={...bag,bagId:crypto.randomUUID()}
  return items[index].bagId
}
export function unpack(c:Character,id:string|undefined){
  if(!id) return c
  return {...c,coinBag:c.coinBag===id?undefined:c.coinBag,
    items:c.items.map(t=>t.packedIn===id?{...t,packedIn:undefined}:t)}
}
