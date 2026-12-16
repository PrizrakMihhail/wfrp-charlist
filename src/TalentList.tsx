import { useState } from 'react'
import { Medal } from 'lucide-react'
import { Edit, Modal } from './ui'
import type { Character } from './model'
import talents from './data/4e/talents.json'
import rules from './data/4e/talent-rules.json'
import './talents.css'

type Talent = Character['talents'][number]
const texts: Record<number,{checks:string;description:string}> = rules
const base = (name:string)=>name.split('(')[0].trim().toLowerCase().replaceAll('ё','е')
const catalogue = new Map(talents.map(t=>[base(t.name),{...t,...texts[t.id]}]))
export const talentInfo=(name:string)=>catalogue.get(base(name))

function Description({text}:{text:string}){
  const blocks:string[][]=[]
  for(const line of text.split('\n').filter(Boolean)){
    const last=blocks.at(-1)
    if(line.includes('|') && last?.[0].includes('|')) last.push(line)
    else blocks.push([line])
  }
  return <>{blocks.map(([first,...rows],i)=>{
    if(!rows.length) return <p key={i}>{first}</p>
    const cells=(row:string)=>row.split('|').slice(0,-1).map(s=>s.trim())
    return <table key={i}><thead><tr>{cells(first).map((s,j)=><th key={j}>{s}</th>)}</tr></thead>
      <tbody>{rows.map((row,k)=><tr key={k}>{cells(row).map((s,j)=><td key={j}>{s}</td>)}</tr>)}</tbody></table>
  })}</>
}

export function TalentCard({entry,fourth,close,preview=false}:{entry:Talent;fourth:boolean;close:()=>void;preview?:boolean}){
  const book=fourth&&!entry.trait?talentInfo(entry.name):undefined
  const notes=book && entry.notes==='Таланты · Максимум — '+book.max?'':entry.notes
  return <Modal title={entry.name} close={close} wide>
    <div className="talent-card">
      <div className="item-heading"><Medal size={30}/><div>
        <b>{entry.trait?'Черта':'Талант'}</b>
        {fourth&&!preview&&' · Уровень '+(entry.rank??1)}
        {book&&' · Максимум '+(book.max==='Нет'?'без ограничения':book.max)}
        {book&&<small>{book.en} · {book.book}</small>}
      </div></div>
      {book?.checks&&<div className="talent-checks"><b>Проверки</b><p>{book.checks}</p></div>}
      {book&&<Description text={book.description}/>}
      {notes&&<>{book&&<h3>Заметки персонажа</h3>}<p>{notes}</p></>}
      {!book&&!notes&&<p className="hint">Описание пока не добавлено.</p>}
    </div>
  </Modal>
}

export function TalentList({c,edit}:{c:Character;edit:(i:number)=>void}){
  const [view,setView]=useState<number>()
  const selected=view===undefined?undefined:c.talents[view]
  return <>
    {c.talents.map((t,i)=><div className="pack-row" key={i}>
      <button className="talent-summary" aria-haspopup="dialog" onClick={()=>setView(i)}>
        <b>{t.name}</b>
        {c.fourth&&<><small>{t.trait?'Черта':'Талант'}</small><span>Ур. {t.rank??1}</span></>}
      </button>
      <Edit what={(t.trait?'черту':'талант')+' «'+t.name+'»'} onClick={()=>edit(i)}/>
    </div>)}
    {selected&&<TalentCard entry={selected} fourth={!!c.fourth} close={()=>setView(undefined)}/>}
  </>
}
