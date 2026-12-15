import items from './data/4e/items.json'
import { current, skillTarget, type Character } from './model'
import { zones } from './library'
export type Item = Character['items'][number]
export type Zone = keyof typeof zones
export const parts = Object.keys(zones) as Zone[]
export const categories = { other:'Имущество', armour:'Броня', melee:'Оружие ближнего боя', ranged:'Оружие дальнего боя' }
export const catalogueTypes = {
  'item-melee-weapon': categories.melee,
  'item-ranged-weapon': categories.ranged,
  'item-ammunition': 'Боеприпасы',
  'item-armor': categories.armour,
  'item-container': 'Контейнеры',
  'item-transport': 'Транспорт',
  'item-other': 'Прочее имущество',
  'item-misc': 'Иное имущество',
}
export function catalogueType(t:typeof items[number]) {
  if (t.source==='item-container' && t.group==='Животные и транспортные средства') return 'Животные и транспорт'
  if (t.source==='item-transport') return 'Животные и транспорт'
  if (t.source==='item-misc') return catalogueTypes['item-other']
  return catalogueTypes[t.source as keyof typeof catalogueTypes] ?? t.group
}
export const zoneNames = (item:Item) => item.zones?.map(k=>zones[k]).join(', ')
export const weapon = (item:Item) => item.category==='melee'||item.category==='ranged'
export const groupSkill = (category:Item['category'],type:string) =>
  (category==='ranged'?'Стрельба':'Рукопашный бой') + (type?' ('+type.toLowerCase()+')':'')
export function fromBook(t:typeof items[number]):Item {
  const category = t.source==='item-armor'?'armour':t.source==='item-melee-weapon'?'melee':t.source==='item-ranged-weapon'?'ranged':'other'
  const covered = t.zones?.replace('Торс','Туловище').split(', ') ?? []
  const item:Item = { name:t.name, quantity:1, weight:t.weight??0, category, price:t.price, type:t.group,
    notes:t.weight===null?'Вес не указан':'', features:[t.qualities,t.effect,t.capacity && 'Вместимость '+t.capacity].filter(Boolean).join(' · ') }
  if(category==='armour') Object.assign(item,{ zones:parts.filter(p=>covered.includes(zones[p])),ap:Number(t.ap),equipped:false })
  if(weapon(item)) Object.assign(item,{ skill:groupSkill(category,t.group), hand:t.name.startsWith('(2Р)')?'Обе руки':'Основная',
    damage:t.damage,reach:t.reach })
  return item
}

// Older catalogue entries stored the category and details together in notes.
export function gear(item:Item):Item {
  if(item.category || !/^(Броня|Ближний бой|Дистанционный бой|Боеприпасы|Ёмкости|Транспорт|Прочее имущество|Иное имущество) · /.test(item.notes)) return item
  const matches = items.filter(t=>t.name===item.name && item.notes.includes(' · '+t.group))
  return matches.length===1 ? {...fromBook(matches[0]),...item} : item
}
export const isWorn=(item:Item)=>!!item.equipped && item.quantity>0
export const toughness=(c:Character)=>Math.floor(current(c,'t')/10)
export function zoneAP(item:Item,z:Zone){
  if(item.broken || !item.zones?.includes(z)) return 0
  return Math.max(0,(item.ap??0)-(item.wear?.[z]??0))
}
export function protection(c:Character){
  const result={...c.armour}
  for(const z of parts) result[z]+=toughness(c)
  for(const item of c.items) if(item.category==='armour' && isWorn(item))
    for(const z of new Set(item.zones)) result[z]+=zoneAP(item,z)
  return result
}
export function weaponTarget(c:Character,item:Item) {
  if(item.broken) return null
  const key=item.skill?.trim().toLowerCase()
  if(!key) return null
  const known=c.skills.find(s=>s.name.toLowerCase()===key)
  if(known) return skillTarget(c,known)
  if(key.startsWith('рукопашный бой')) return current(c,'ws')
  return null
}
export function damageText(c:Character,item:Item){
  const formula=item.damage??''
  const m=formula.match(/^\+?РС\s*([+-]\d+)$/i)
  return m ? formula+' ('+(Math.floor(current(c,'s')/10)+Number(m[1]))+')' : formula||'—'
}
