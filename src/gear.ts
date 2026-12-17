import {ranks} from './talentEffects'
import items from './data/4e/items.json'
import { current, newId, skillTarget, type Character } from './model'
import { zones } from './library'
export type Item = Character['items'][number]
export type Zone = keyof typeof zones
export const parts = Object.keys(zones) as Zone[]
export const categories = { other:'Имущество', armour:'Броня', melee:'Оружие ближнего боя', ranged:'Оружие дальнего боя', ammo:'Боеприпасы' }
export const catalogueTypes = {
  'item-melee-weapon': categories.melee,
  'item-ranged-weapon': categories.ranged,
  'item-ammunition': categories.ammo,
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
const packSuffix=/ \((\d+) (?:штук[аи]?|шт\.?)\)$/i
export const packSize=(name:string)=>Number(name.match(packSuffix)?.[1])||1
const singleName=(s:string)=>s.replace(packSuffix,'')
export function fromBook(t:typeof items[number]):Item {
  const category = t.source==='item-armor'?'armour':t.source==='item-melee-weapon'?'melee':t.source==='item-ranged-weapon'?'ranged':t.source==='item-ammunition'?'ammo':'other'
  const covered = t.zones?.replace('Торс','Туловище').split(', ') ?? []
  const quantity=packSize(t.name)
  const item:Item = { name:singleName(t.name), quantity, weight:(t.weight??0)/quantity, category,
    price:quantity>1&&t.price?t.price+' за '+quantity+' шт.':t.price, type:t.group,
    notes:t.weight===null?'Вес не указан':'', features:[t.qualities,t.effect,t.capacity && 'Вместимость '+t.capacity].filter(Boolean).join(' · ') }
  if(category==='armour') Object.assign(item,{ zones:parts.filter(p=>covered.includes(zones[p])),ap:Number(t.ap),equipped:false })
  if(category==='ammo') Object.assign(item,{damage:t.damage,reach:t.reach})
  if(weapon(item)) Object.assign(item,{ skill:groupSkill(category,t.group), hand:t.name.startsWith('(2Р)')?'Обе руки':'Основная',
    damage:t.damage,reach:t.reach })
  return item
}

const ammoBook=items.filter(t=>t.source==='item-ammunition')
// Older catalogue entries stored the category and details together in notes.
export function gear(item:Item):Item {
  if(item.category==='other'&&item.type){
    const ref=ammoBook.find(t=>t.group===item.type&&(t.name===item.name||singleName(t.name)===item.name))
    if(ref) return {...item,category:'ammo',damage:item.damage??ref.damage,reach:item.reach??ref.reach,
      features:[ref.qualities,item.features].filter(Boolean).join(' · ')}
  }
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
export function selectedAmmo(c:Character,item:Item){
  if(!c.fourth||item.category!=='ranged'||!item.ammoRef||item.broken) return
  const stack=c.items.find(t=>t.ammoId===item.ammoRef)
  if(stack?.category==='ammo'&&stack.quantity>0&&!stack.broken) return stack
}

// Store the stack ID, never its position, name or calculated bonuses.
export function withAmmo(c:Character,index:number,value:string):Character {
  const items=[...c.items]
  const item=gear(items[index])
  if(!c.fourth||item.category!=='ranged') throw new Error('Проверьте категорию предмета.')
  let ammoRef:string|undefined
  if(value!==''){
    const slot=Number(value)
    const stack=items[slot]&&gear(items[slot])
    if(!stack||slot===index||stack.category!=='ammo'||stack.broken||!stack.quantity)
      throw new Error('Боеприпасы недоступны.')
    ammoRef=stack.ammoId||newId()
    items[slot]={...stack,ammoId:ammoRef}
  }
  items[index]={...item,ammoRef}
  return {...c,items}
}

export function forgetAmmo(c:Character,id?:string):Character {
  if(!id) return c
  return {...c,items:c.items.map(t=>t.ammoRef===id?{...t,ammoRef:undefined}:t)}
}

function modifier(s:string){
  return s.trim().replace(/[−–]/g,'-').replace(/\s/g,'')
}

export function reachText(c:Character,item:Item,ammo:Item|null|undefined=selectedAmmo(c,item)){
  const raw=item.reach?.trim()??''
  const strength=item.category==='ranged'&&c.fourth&&raw.match(/^РС(?:\s*[×хx*]\s*(\d+))?$/i)
  const base=strength?String(Math.floor(current(c,'s')/10)*Number(strength[1]??1)):raw
  const mod=modifier(ammo?.reach??'')
  if(!mod||mod==='-') return base
  const half=/^(?:[×xх*]0[.,]5|[÷/]2)$/i.test(mod)
  const numeric=/^[+-]?\d+$/.test(mod)
  const m=base.replace(',','.').match(/^(\d+(?:\.\d+)?)(\s*\(.*\))?$/)
  if(m&&(half||numeric)){
    const value=half?Number(m[1])/2:Math.max(0,Number(m[1])+Number(mod))
    return String(value).replace('.',',')+(m[2]??'')
  }
  return [base,ammo?.reach].filter(Boolean).join(' ')
}

export function combinedFeatures(item:Item,ammo?:Item){
  if(!ammo?.features) return item.features??''
  const parts=(item.features??'').split(/,\s*|\s*·\s*/).filter(Boolean)
  for(const trait of ammo.features.split(/,\s*|\s*·\s*/).filter(Boolean)){
    const add=trait.match(/^(.+?) \(\+(\d+)\)$/)
    if(add){
      const i=parts.findIndex(p=>p.startsWith(add[1]+' (')&&/\(\d+\)$/.test(p))
      if(i>=0){
        parts[i]=parts[i].replace(/\((\d+)\)$/,(_,n)=>'('+(Number(n)+Number(add[2]))+')')
        continue
      }
    }
    if(!parts.some(p=>p.toLowerCase()===trait.toLowerCase())) parts.push(trait)
  }
  return parts.join(', ')
}

export function damageText(c:Character,item:Item,ammo:Item|null|undefined=selectedAmmo(c,item)):string{
  const formula=item.damage??''
  const m=formula.match(/^\+?РС\s*([+-]\d+)$/i)
  const bonus=item.category==='melee'?ranks(c,75):item.category==='ranged'?ranks(c,139):0
  const mod=modifier(ammo?.damage??'')
  if(mod&&mod!=='-'){
    if(!/^[+-]?\d+$/.test(mod)) return [damageText(c,item,null),ammo?.damage].filter(Boolean).join(' · ')
    const sum=Number(mod)+bonus
    if(m){
      const total=Number(m[1])+sum
      return 'РС'+(total<0?'':'+')+total+' ('+(Math.floor(current(c,'s')/10)+total)+')'
    }
    if(/^[+-]?\d+$/.test(formula)){
      const total=Number(formula)+sum
      return (total>=0?'+':'')+total
    }
    return [formula,sum>=0?'+'+sum:String(sum)].filter(Boolean).join(' ')
  }
  const add=bonus&&formula?' + '+bonus:''
  if(m) return formula+add+' ('+(Math.floor(current(c,'s')/10)+Number(m[1])+bonus)+')'
  return formula?formula+add:'—'
}
