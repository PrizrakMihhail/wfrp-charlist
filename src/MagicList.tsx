import { useState, type ReactNode } from 'react'
import { Sparkles } from 'lucide-react'
import { Edit, Modal } from './ui'
import { Description } from './RuleDescription'
import type { Character } from './model'
import magic from './data/4e/magic.json'
import rules from './data/4e/magic-rules.json'
import './magic.css'

export type Spell=Character['spells'][number]
const texts:Record<string,{range:string;target:string;duration:string;description:string}>=rules
const types:Record<string,string>={spell:'Заклинание',blessing:'Благословение',miracle:'Чудо',rune:'Руна'}
const norm=(s:string)=>s.toLowerCase().replaceAll('ё','е').trim()
const catalogue=magic.map(row=>{
  const key=row.source+'/'+row.id
  return {...row,key,...texts[key]}
})
const byKey=new Map(catalogue.map(row=>[row.key,row]))
export const spellCatalogue=catalogue.filter(t=>t.source==='spell')
const byName=new Map<string,typeof catalogue>()
for(const row of catalogue){
  const key=norm(row.name)
  byName.set(key,[...byName.get(key)??[],row])
}
export const magicVariants=(name:string)=>byName.get(norm(name))??[]
export function magicInfo(entry:Spell){
  if(entry.magicKey) return byKey.get(entry.magicKey)
  const matches=magicVariants(entry.name)
  if(matches.length<2) return matches[0]
  const grouped=matches.filter(t=>entry.notes.includes(t.group))
  if(grouped.length===1) return grouped[0]
  const cast=(grouped.length?grouped:matches).filter(t=>(t.casting??0)===entry.casting)
  return cast.length===1?cast[0]:undefined
}
export function spellThreshold(entry:Spell,fourth:boolean){
  if(!fourth) return 'Число сотворения'
  const info=magicInfo(entry)
  if(info?.source==='rune') return 'Требуется УУ'
  if(info?.casting===null) return ''
  return 'Порог'
}

export const isSpell=(entry:Spell)=>(magicInfo(entry)?.source??'spell')==='spell'
export const fromGrimoire=(entry:Spell)=>!!entry.grimoire&&isSpell(entry)
export const castingValue=(entry:Spell)=>fromGrimoire(entry)?entry.casting*2:entry.casting

export function MagicCard({entry,fourth,close,children}:{entry:Spell;fourth:boolean;close:()=>void;children?:ReactNode}){
  const info=fourth?magicInfo(entry):undefined
  const label=spellThreshold(entry,fourth)
  const stats=[[label,label?String(fourth?castingValue(entry):entry.casting):''],['Дальность',info?.range],['Цель',info?.target],['Длительность',info?.duration]].filter(([,v])=>v)
  return <Modal title={entry.name} close={close} wide>
    <div className="talent-card magic-card">
      <div className="item-heading"><Sparkles size={28}/><div>
        <b>{info?types[info.source]+' · '+info.group:'Заклинание'}</b>
        {info&&<small>{[info.en,info.book].filter(Boolean).join(' · ')}</small>}
      </div></div>
      {!!stats.length&&<dl>{stats.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {fourth&&fromGrimoire(entry)&&<p className="talent-checks">Из гримуара · Порог {entry.casting} × 2 = {castingValue(entry)}. Для чтения нужны обе руки и владение соответствующей школой магии (с. 236, 238).</p>}
      {children}
      {info&&<Description text={info.description}/>}
      {entry.notes&&<>{info&&<h3>Заметки персонажа</h3>}<p>{entry.notes}</p></>}
      {fourth&&!info&&magicVariants(entry.name).length>1&&<p className="hint">Для этого названия есть несколько версий. Выберите источник при редактировании.</p>}
      {!info&&!entry.notes&&<p className="hint">Описание пока не добавлено.</p>}
    </div>
  </Modal>
}

export function MagicList({c,edit}:{c:Character;edit:(index:number)=>void}){
  const [view,setView]=useState<number>()
  const selected=view===undefined?undefined:c.spells[view]
  return <>
    {c.spells.map((entry,i)=>{
      if(c.fourth&&isSpell(entry)) return null
      const info=c.fourth?magicInfo(entry):undefined
      const label=spellThreshold(entry,!!c.fourth)
      return <div key={i} className="pack-row">
        <button className="magic-summary" aria-haspopup="dialog" onClick={()=>setView(i)}>
          <span><b>{entry.name}</b>{info&&<small>{types[info.source]} · {info.group}</small>}</span>
          {label&&<strong>{label} {entry.casting}</strong>}
        </button>
        <Edit what={'запись «'+entry.name+'»'} onClick={()=>edit(i)}/>
      </div>
    })}
    {selected&&<MagicCard entry={selected} fourth={!!c.fourth} close={()=>setView(undefined)}/>}
  </>
}
