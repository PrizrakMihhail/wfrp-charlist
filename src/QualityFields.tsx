import {useState} from 'react'
import {Plus,X} from 'lucide-react'
import {allowed,useContent} from './content'
import type {Item} from './gear'
import {findQuality,qualities,Qualities,qualityText} from './Qualities'

type Quality=typeof qualities[number]
export function qualityOptions(category:Item['category'],flaw:boolean){
  const group=category==='armour'?'брони':category==='melee'||category==='ranged'||category==='ammo'?'оружия':''
  const common=flaw?'Общий изъян':'Общее достоинство'
  const specific=(flaw?'Изъян ':'Достоинство ')+group
  return qualities.filter(q=>q.detail===common||q.detail===specific)
}

function parameter(q:Quality){
  const levels=q.name==='Прочный'||q.name==='Красивый'
  const label=levels?'Уровень':q.name.match(/\((.+)\)$/)?.[1]
  if(!label) return
  const [min,max]=q.id===42?[7,9]:q.id===41?[40,80]:[1,undefined]
  return {label:label[0].toUpperCase()+label.slice(1),levels,min,max}
}

export function qualityLabel(q:Quality,value:string,additive=false){
  const param=parameter(q)
  if(!param) return q.name
  const n=Number(value)
  if(!/^\d+$/.test(value)||!Number.isSafeInteger(n)||n<param.min||(param.max&&n>param.max)) return ''
  return q.name.split(' (')[0]+(param.levels?' х'+n:' ('+(additive?'+':'')+n+(q.id===42?'+':'')+')')
}

// Only standalone properties are editable. Leave free text and alternatives intact.
const split=(text:string)=>text.split(/([,;·\n]\s*)/)
export function selectedQualities(text:string){
  return split(text).flatMap((part,index)=>{
    const label=part.trim()
    const quality=findQuality(label)
    return quality?[{index,label,id:quality.id}]:[]
  })
}
export function removeQuality(text:string,index:number){
  const parts=split(text)
  if(index===0) parts.splice(0,2)
  else parts.splice(index-1,2)
  return parts.join('')
}

export function QualityFields({category,initial=''}:{category:Item['category'];initial?:string}){
  const content=useContent()
  const [text,setText]=useState(initial)
  const [flaw,setFlaw]=useState(false)
  const [id,select]=useState(0)
  const [value,setValue]=useState('')
  const [additive,setAdditive]=useState(false)
  const selected=selectedQualities(text)
  const options=qualityOptions(category,flaw).filter(q=>allowed(q,content)&&!selected.some(s=>s.id===q.id))
  const choice=options.find(q=>q.id===id)
  const param=choice&&parameter(choice)
  const modifier=category==='ammo'&&param&&!param.levels&&choice?.detail.endsWith('оружия')
  const label=choice&&qualityLabel(choice,value,!!modifier&&additive)
  const next=label?[text.trimEnd(),label].filter(Boolean).join(' · '):''
  function choose(q?:Quality){
    select(q?.id??0)
    setValue(String(q?parameter(q)?.min??1:1))
    setAdditive(false)
  }
  function add(){
    if(!next||next.length>20000) return
    setText(next)
    choose()
  }
  return <div className="gear-qualities">
    <div className="options" role="group" aria-label="Свойства предмета">
      {['Достоинства','Недостатки'].map((title,i)=><button type="button" key={title} aria-pressed={flaw===!!i}
        onClick={()=>{setFlaw(!!i);choose()}}>{title}</button>)}
    </div>
    <select aria-label={flaw?'Выбрать недостаток':'Выбрать достоинство'} value={choice?.id??0}
      onChange={e=>choose(options.find(q=>q.id===Number(e.target.value)))}>
      <option value={0}>{options.length?'Выберите свойство':'Все свойства добавлены'}</option>
      {[...new Set(options.map(q=>q.detail))].sort().map(group=><optgroup key={group} label={group}>
        {options.filter(q=>q.detail===group).map(q=><option key={q.id} value={q.id}>{q.name}</option>)}
      </optgroup>)}
    </select>
    {choice&&<>
      <p className="hint">{qualityText[choice.id]}</p>
      {modifier&&<label className="wear-check"><input type="checkbox" checked={additive}
        onChange={e=>setAdditive(e.target.checked)}/>Прибавить к значению оружия</label>}
      <div className="quality-add">
        {param&&<label>{param.label}<input inputMode="numeric" value={value}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();add()}}}
          onChange={e=>setValue(e.target.value)}/></label>}
        <button type="button" className="outline" disabled={!next||next.length>20000}
          onClick={add}><Plus size={16}/>Добавить</button>
      </div>
      {!label&&<small>Укажите целое число в допустимом диапазоне.</small>}
      {next.length>20000&&<small>Недостаточно места в поле «Особенности».</small>}
    </>}
    {selected.length>0&&<div className="quality-tags">{selected.map(s=><span key={s.index}>
      <Qualities text={s.label}/>
      <button type="button" className="icon" aria-label={'Убрать свойство · '+s.label}
        onClick={()=>setText(removeQuality(text,s.index))}><X size={16}/></button>
    </span>)}</div>}
    <label>Особенности<textarea name="features" maxLength={20000} value={text} onChange={e=>setText(e.target.value)}/></label>
  </div>
}
