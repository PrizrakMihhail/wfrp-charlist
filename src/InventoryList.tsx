import { loadStatus } from './model'
import { Qualities } from './Qualities'
import { useState } from 'react'
import { Backpack, Shield, Shirt, Swords } from 'lucide-react'
import { damageText, reachText, selectedAmmo, combinedFeatures, categories, gear, isWorn, weapon, zoneAP, type Item } from './gear'
import { zones } from './library'
import { Edit, Modal, type SheetProps } from './ui'
import './inventory.css'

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

export function InventoryList({c,save,edit}:Pick<SheetProps,'c'|'save'> & {edit:(index:number)=>void}){
  const [view,setView]=useState<number>()
  const [error,setError]=useState('')
  const load=loadStatus(c)
  const rows=c.items.map((entry,i)=>({item:gear(entry),i}))
    .sort((a,b)=>Number(isWorn(b.item))-Number(isWorn(a.item)))
  function toggle(item:Item,i:number){
    const items=[...c.items]
    items[i]={...item,packedIn:undefined,equipped:!isWorn(item)}
    try { save({...c,items});setError('') }
    catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить изменение.')}
  }
  return <>
    <p className="hint">Общая нагрузка · {load.total}{c.fourth&&' / '+load.limit+(c.countCoinWeight===false?' · Вес монет отключён':' · Вес монет '+load.money.net+' из '+load.coins+' (1 за '+load.rate+')')}</p>
    {load.warning&&<p className="error">{load.warning}</p>}
    {error&&<p role="alert" className="error">{error}</p>}
    {rows.map(({item:t,i})=>{
      const worn=isWorn(t)
      const row=load.rows[i]
      const action=(worn?'Снять ':'Надеть ')+t.name
      return <div key={i} className={'pack-row'+(worn?' worn':'')}>
        <button className="pack-summary" onClick={()=>setView(i)}>
          <span><b>{t.name}</b><small>{categoryName(t)}{row.bag>=0&&' · Внутри: '+c.items[row.bag].name}
            {row.space>0&&<span className={row.used>row.space?'error':''}> · Заполнено {row.used} / {row.space}{row.used>row.space?' · Переполнено':''}</span>}</small></span>
          <span>{t.quantity} шт.</span><span title={'За единицу: '+t.weight+' · До упаковки: '+row.raw}>Вес {row.net}</span><span>{t.price||'—'}</span>
        </button>
        <button className="icon" title={action} aria-label={action} aria-pressed={worn} disabled={!t.quantity} onClick={()=>toggle(t,i)}><Shirt size={18}/></button>
        <Edit what={'предмет «'+t.name+'»'} onClick={()=>edit(i)}/>
      </div>
    })}
    {view!==undefined && c.items[view] && <ItemCard c={c} item={gear(c.items[view])} close={()=>setView(undefined)}/>}
  </>
}
