import { loadStatus } from './model'
import { Qualities } from './Qualities'
import { useState } from 'react'
import {createPortal} from 'react-dom'
import { Backpack, ChevronDown, Shield, Shirt, Swords, Minus, Plus } from 'lucide-react'
import { damageText, reachText, selectedAmmo, combinedFeatures, categories, gear, isWorn, weapon, zoneAP, forgetAmmo, type Item } from './gear'
import { unpack } from './load'
import { zones } from './library'
import { Edit, Modal, type SheetProps } from './ui'
import './inventory.css'
import {ItemGrip,reorderItems} from './ItemGrip'

const categoryName=(t:Item)=>t.category && t.category!=='other'?categories[t.category]:t.type||categories.other
export function ItemCard({item:t,close,c}:{item:Item;c?:SheetProps['c'];close:()=>void}){
  const ammo=c&&selectedAmmo(c,t)
  const features=combinedFeatures(t,ammo)
  const Icon=t.category==='armour'?Shield:weapon(t)?Swords:Backpack
  const damaged=t.zones?.some(z=>zoneAP(t,z)<(t.ap??0))
  return <Modal title={t.name} close={close}>
    <div className="item-card">
      <div className="item-heading"><Icon size={34}/><div>
        <b>{categoryName(t)}</b>{t.type && t.type!==categoryName(t) && <span> · {t.type}</span>}
        <small>{isWorn(t)?'Надето':'В багаже'} · {t.broken?'Сломано':damaged?'Повреждено':'Целое'}</small>
      </div></div>
      <dl>
        <div><dt>Количество</dt><dd>{t.quantity}</dd></div>
        <div><dt>Вес за шт.</dt><dd>{t.weight}</dd></div>
        <div><dt>Цена за шт.</dt><dd>{t.price||'—'}</dd></div>
      </dl>
      {t.category==='armour' && <><h3>Защита по зонам</h3>
        {!t.zones?.length && <p>Зоны не выбраны</p>}
        {t.zones?.map(z=><div key={z} className="split row">{zones[z]}<b>{zoneAP(t,z)} / {t.ap??0} КБ</b></div>)}</>}
      {ammo&&<div className="split row">Боеприпасы<b>{ammo.name} × {ammo.quantity}</b></div>}
      {t.category==='ammo'&&<>
        <div className="split row">Поправка к урону<b>{t.damage||'—'}</b></div>
        <div className="split row">Поправка к дальности<b>{t.reach||'—'}</b></div>
      </>}
      {weapon(t)&&<>{[['Рука',t.hand],['Навык',t.skill],['Урон',c?damageText(c,t):t.damage],['Длина / дальность',c?reachText(c,t):t.reach]].map(([k,v])=>
        <div key={k} className="split row">{k}<b>{v||'—'}</b></div>)}</>}
      {features && <><h3>Особенности</h3><p><Qualities text={features}/></p></>}
      {t.notes && <><h3>Заметки</h3><p>{t.notes}</p></>}
    </div>
  </Modal>
}

export function changeQuantity(c:SheetProps['c'],index:number,quantity:number){
  if(!Number.isInteger(quantity)||quantity<0||quantity>999999) throw new Error('Введите целое число от 0 до 999999.')
  const items=[...c.items]
  const item=items[index]
  items[index]={...item,quantity,...(quantity===0?{equipped:false}:{})}
  const next={...c,items}
  return quantity?next:unpack(forgetAmmo(next,item.ammoId),item.bagId)
}

function Quantity({item,change}:{item:Item;change:(n:number)=>void}){
  const [draft,setDraft]=useState<string>()
  const {name,quantity}=item
  return <div className="pack-count">
    <button aria-label={'Уменьшить количество · '+name} disabled={!quantity} onClick={()=>change(quantity-1)}><Minus size={16}/></button>
    <input aria-label={'Количество · '+name} type="text" inputMode="numeric" value={draft??String(quantity)}
      onFocus={e=>e.currentTarget.select()} onChange={e=>setDraft(e.target.value)}
      onKeyDown={e=>{
        if(e.key==='Escape'){setDraft(undefined);e.currentTarget.value=String(quantity)}
        if(e.key==='Enter'||e.key==='Escape') e.currentTarget.blur()
      }}
      onBlur={e=>{
        const value=e.currentTarget.value.trim()
        setDraft(undefined)
        if(value&&value!==String(quantity)) change(/^\d+$/.test(value)?Number(value):NaN)
      }}/>
    <button aria-label={'Увеличить количество · '+name} disabled={quantity>=999999} onClick={()=>change(quantity+1)}><Plus size={16}/></button>
  </div>
}

type InventoryProps=Pick<SheetProps,'c'|'save'> & (
  {edit:(index:number)=>void;sheetRow?:never;load?:never} |
  {edit?:never;sheetRow:(i:number,open:()=>void)=>React.ReactNode;load:ReturnType<typeof loadStatus>}
)
export function InventoryList({c,save,edit,sheetRow,load=loadStatus(c)}:InventoryProps){
  const storageKey='inventory.collapsed.'+c.id
  const [collapsed,setCollapsed]=useState<Set<string>>(()=>{
    try {return new Set(JSON.parse(localStorage.getItem(storageKey)??'[]'))}
    catch {return new Set<string>()}
  })
  function toggleContents(id:string){
    const next=new Set(collapsed)
    if(next.has(id)) next.delete(id)
    else next.add(id)
    setCollapsed(next)
    try {localStorage.setItem(storageKey,JSON.stringify([...next]))}
    catch { /* The toggle still works without browser storage. */ }
  }
  const [view,setView]=useState<number>()
  const [error,setError]=useState('')
  const contents=new Map<number,number[]>()
  load.rows.forEach(({bag},i)=>{
    if(!contents.has(bag)) contents.set(bag,[])
    contents.get(bag)!.push(i)
  })
  const roots=(contents.get(-1)??[]).filter(i=>{
    if(!sheetRow||contents.has(i)||load.money.bag===i) return true
    const item=gear(c.items[i])
    return !isWorn(item)||(!weapon(item)&&item.category!=='armour')
  }).sort((a,b)=>Number(isWorn(c.items[b]))-Number(isWorn(c.items[a])))
  function toggle(item:Item,i:number){
    const items=[...c.items]
    items[i]={...item,packedIn:undefined,equipped:!isWorn(item)}
    try { save({...c,items});setError('') }
    catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить изменение.')}
  }
  return <>
    {!sheetRow&&<p className="hint">Общая нагрузка · {load.total}{c.fourth&&' / '+load.limit+(!c.countCoinWeight?' · Вес монет отключён':' · Вес монет '+load.money.net+' из '+load.coins+' (1 за '+load.rate+')')}</p>}
    {!sheetRow&&load.warning&&<p className="error">{load.warning}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    {roots.map(renderItem)}
    {sheetRow&&!roots.length&&'—'}
    {view!==undefined && c.items[view] && createPortal(<ItemCard c={c} item={gear(c.items[view])} close={()=>setView(undefined)}/>,document.body)}
  </>
  function renderItem(i:number):React.ReactElement{
      const t=gear(c.items[i])
      const worn=isWorn(t)
      const row=load.rows[i]
      const children=contents.get(i)??[]
      const wallet=load.money.bag===i
      const count=children.length+Number(wallet)
      const folded=!!t.bagId&&collapsed.has(t.bagId)
      const disclosure=(folded?'Развернуть':'Свернуть')+' содержимое · '+t.name
      const action=(worn?'Снять ':'Надеть ')+t.name
      return <div key={i} data-slot={i} data-group={row.bag>=0?'bag-'+row.bag:worn?'worn':'stored'}>
        <div className={sheetRow?'sheet-item':'pack-row'+(worn?' worn':'')}>
        <ItemGrip index={i} name={t.name} move={to=>{
          const items=reorderItems(c.items,i,to,load.rows)
          if(items===c.items) return
          try {save({...c,items});setError('')}
          catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить порядок предметов.')}
        }}/>
        {count>0&&t.bagId&&<button type="button" className="pack-fold" aria-expanded={!folded}
          aria-label={disclosure} title={disclosure} onClick={()=>toggleContents(t.bagId!)}>
          <ChevronDown size={18}/>{count}
        </button>}
        {sheetRow?sheetRow(i,()=>setView(i)):<>
        <button className="pack-summary" onClick={()=>setView(i)}>
          <span><b>{t.name}</b><small>{categoryName(t)}{row.bag>=0&&' · Внутри: '+c.items[row.bag].name}
            {row.space>0&&<span className={row.used>row.space?'error':''}> · Заполнено {row.used} / {row.space}{row.used>row.space?' · Переполнено':''}</span>}</small></span>
          <span title={'За единицу: '+t.weight+' · До упаковки: '+row.raw}>Вес {row.net}</span><span>{t.price||'—'}</span>
        </button>
        <Quantity item={t} change={n=>{
          try {save(changeQuantity(c,i,n));setError('')}
          catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить количество.')}
        }}/>
        <button className="icon" title={action} aria-label={action} aria-pressed={worn} disabled={!t.quantity} onClick={()=>toggle(t,i)}><Shirt size={18}/></button>
        <Edit what={'предмет «'+t.name+'»'} onClick={()=>edit(i)}/>
        </>}
        </div>
        {count>0&&(!folded||sheetRow)&&<div className="pack-contents" hidden={folded} role="group" aria-label={'Содержимое · '+t.name}>
          {children.map(renderItem)}
          {wallet&&<div className="pack-wallet">Кошелёк · {c.gold} ЗК · {c.silver} СШ · {c.copper} МП</div>}
        </div>}
      </div>
  }
}
