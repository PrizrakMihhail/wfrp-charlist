import {useState} from 'react'
import {createPortal} from 'react-dom'
import {reachText,type Item} from './gear'
import type {Character} from './model'
import {Modal} from './ui'
import {ranks} from './talentEffects'

// Книга правил 4e, стр. 295 и 297. Границы включают указанное расстояние.
const bands=[
  ['Ближняя (в упор)',0.1,40],['Короткая',0.5,20],['Средняя',1,0],['Дальняя',2,-10],['Предельная',3,-30]
] as const
const yards=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:5})

export function rangeBands(value:string,type?:string,c?:Character){
  const match=value.match(/^(\d+(?:[.,]\d+)?)(?:\s*\(мин\.?\s*(\d+)\))?$/i)
  if(!match) return null
  const base=Number(match[1].replace(',','.'))
  const min=Number(match[2]??0)
  if(!Number.isFinite(base)||base<=0) return null
  const limited=type?.trim().toLowerCase()==='ловчее'
  const sniper=c&&ranks(c,124)>0
  return bands.map(([name,factor,standard])=>{
    const end=base*factor
    const modifier=sniper&&factor===2?0:sniper&&factor===3?standard/2:standard
    return {name,standard,modifier,limit:end<min||limited&&factor>1?null:yards.format(end)}
  })
}

export function RangeValue({c,item}:{c:Character,item:Item}){
  const [open,setOpen]=useState(false)
  const value=reachText(c,item)
  const rows=c.fourth&&item.category==='ranged'&&rangeBands(value,item.type,c)
  if(!rows) return <>{value}</>
  return <>
    <button type="button" className="range-value" aria-haspopup="dialog"
      aria-label={'Дистанции · '+item.name+' · '+value+' ярд.'}
      onClick={()=>setOpen(true)}>{value}</button>
    {open&&createPortal(<Modal title="Дистанции" close={()=>setOpen(false)}>
      <div className="range-info">
        <strong>{item.name} · {value} ярд.</strong>
        <dl>{rows.map(({name,limit,standard,modifier})=><div key={name}>
          <dt>{name}</dt><dd>{limit===null?'Недоступна':<>до {limit}
            <b>{standard!==modifier&&<s>{standard}</s>}{modifier>0?'+':''}{modifier}</b>
          </>}</dd>
        </div>)}</dl>
        {rows.some(r=>r.limit!==null&&r.standard!==r.modifier)&&<p className="hint">Учтён «Снайпер». Исходные штрафы зачёркнуты.</p>}
        <small>Справа — поправка к проверке стрельбы. Расстояния в ярдах, включительно. Книга правил, с. 161 и 297.</small>
      </div>
    </Modal>,document.body)}
  </>
}
