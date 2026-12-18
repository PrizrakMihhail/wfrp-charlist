import { useState } from 'react'
import { createPortal } from 'react-dom'
import reference from './data/4e/reference.json'
import descriptions from './data/4e/qualities.json'
import { Modal } from './ui'

export const qualityText: Record<string,string> = descriptions
const normalize=(s:string)=>s.toLowerCase().replaceAll('ё','е')
export const qualities=reference.filter(q=>q.source==='quality')
const byName=new Map(qualities.map(q=>[normalize(q.name.split(' (')[0]),q]))
const names=[...byName.keys(),'гибкое'].map(n=>n.replaceAll('е','[её]')).join('|')
const pattern=new RegExp(String.raw`(?<![\p{L}\d-])((?:${names})(?:\s*(?:\(\+?\d+\+?\)|[хx×]\s*\d+))?)(?![\p{L}\d-])`,'giu')
export function findQuality(label:string){
  const key=normalize(label).replace(/\s*(?:\(\+?\d+\+?\)|[хx×]\s*\d+)$/u,'')
  return byName.get(key==='гибкое'?'гибкая':key)
}

export function Qualities({text}:{text:string}){
  const [active,setActive]=useState('')
  const selected=findQuality(active)
  return <>{text.split(pattern).map((part,i)=>i%2===0?part:
    <button className="quality-link" type="button" aria-haspopup="dialog" key={i} onClick={()=>setActive(part)}>{part}</button>)}
    {selected && createPortal(<Modal title={active} close={()=>setActive('')}>
      <div className="quality-info">
        <small>{selected.detail} · {selected.en}</small>
        <p>{qualityText[selected.id]}</p>
        <small>{selected.book} · 4ed.wfrp.su</small>
      </div>
    </Modal>,document.body)}
  </>
}
