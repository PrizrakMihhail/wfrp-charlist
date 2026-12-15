import { useState } from 'react'
import { categories, groupSkill, parts, type Item, type Zone } from './gear'
import { zones } from './library'
import { field, num } from './ui'
import type { Character } from './model'
import items from './data/4e/items.json'

export function gearFields(data:FormData):Partial<Item>{
  const category=field(data,'category') as Item['category']
  const covered=data.getAll('zones') as Zone[]
  const ap=num(data,'ap')
  const wear=Object.fromEntries(covered.map(z=>[z,Math.min(ap,num(data,'wear-'+z))]))
  return { category, equipped:num(data,'quantity')>0 && data.has('equipped'),broken:field(data,'condition')==='broken',type:field(data,'type'), price:field(data,'price'), features:field(data,'features'),
    ...(category==='armour'?{ap,zones:covered,wear}:{}),
    ...(category==='melee'||category==='ranged'?{hand:field(data,'hand'),skill:field(data,'skill'),damage:field(data,'damage'),reach:field(data,'reach')}:{}),
  }
}

export function GearFields({item,c}:{item?:Item;c:Character}){
  const [category,setCategory]=useState(item?.category??'other')
  const [type,setType]=useState(item?.type??'')
  const [skill,setSkill]=useState(item?.skill)
  const [covered,setCovered]=useState(item?.zones??[])
  const [wear,setWear]=useState(item?.wear??{})
  const [ap,setAp]=useState(String(item?.ap??0))
  const [broken,setBroken]=useState(!!item?.broken)
  return <>
    <div className="fields">
      <label>Состояние<select name="condition" value={broken?'broken':'whole'} onChange={e=>setBroken(e.target.value==='broken')}>
        <option value="whole">{category==='armour'?'По зонам':'Целое'}</option>
        <option value="broken">{category==='armour'?'Сломано':'Сломанное'}</option>
      </select></label>
      <label className="wear-check"><input name="equipped" type="checkbox" defaultChecked={item?.equipped}/>Надето</label>
    </div>
    <div className="fields">
      <label>Категория<select name="category" value={category} onChange={e=>{setCategory(e.target.value as typeof category);setSkill(undefined)}}>
        {Object.entries(categories).map(([v,n])=><option key={v} value={v}>{n}</option>)}
      </select></label>
      <label>Тип<input name="type" maxLength={120} list="gear-types" value={type} onChange={e=>setType(e.target.value)}/></label>
      <datalist id="gear-types">{[...new Set(items.map(t=>t.group))].sort().map(t=><option key={t}>{t}</option>)}</datalist>
      <label>Цена за единицу<input name="price" maxLength={120} defaultValue={item?.price} placeholder="Кроны, шиллинги, пенни"/></label>
      {category==='armour'&& <label>Класс брони<input type="number" name="ap" required min={0} max={999} value={ap} onChange={e=>setAp(e.target.value)}/></label>}
    </div>
    {category==='armour' && <fieldset className="coverage"><legend>Зоны защиты</legend>
      {parts.map(p=><label key={p}><input name="zones" type="checkbox" value={p} checked={covered.includes(p)} onChange={e=>setCovered(e.target.checked?[...covered,p]:covered.filter(k=>k!==p))}/>{zones[p]}</label>)}
      <div className="zone-state">
        {broken && <p className="hint">Все зоны дают 0 КБ. При возврате в режим «По зонам» сохранятся отдельные повреждения.</p>}
        {covered.map(z=>{
          const lost=Math.min(+ap,wear[z]??0)
          const value=broken?0:+ap-lost
          return <div key={z}>
            <input type="hidden" name={'wear-'+z} value={lost}/>
            <span>{zones[z]}</span>
            <button type="button" aria-label={'Снизить КБ · '+zones[z]} disabled={value<=0} onClick={()=>setWear({...wear,[z]:lost+1})}>−</button>
            <b>{value} / {+ap}</b>
            <button type="button" aria-label={'Повысить КБ · '+zones[z]} disabled={broken||!lost} onClick={()=>setWear({...wear,[z]:lost-1})}>+</button>
          </div>
        })}
      </div>
    </fieldset>}
    {(category==='melee'||category==='ranged') && <div className="fields">
      <label>Рука<select name="hand" defaultValue={item?.hand==='В багаже'?'Основная':item?.hand??'Основная'}>
        {['Основная','Вторая','Обе руки'].map(h=><option key={h}>{h}</option>)}
      </select></label>
      <label>Навык проверки<input name="skill" list="roll-skills" maxLength={120} value={skill??groupSkill(category,type)} onChange={e=>setSkill(e.target.value)}/></label>
      <datalist id="roll-skills">{c.skills.map((s,i)=><option key={i}>{s.name}</option>)}</datalist>
      <label>Урон<input name="damage" maxLength={120} defaultValue={item?.damage}/></label>
      <label>Длина / дальность<input name="reach" maxLength={120} defaultValue={item?.reach}/></label>
    </div>}
    <label>Особенности<textarea name="features" maxLength={20000} defaultValue={item?.features}/></label>
  </>
}
