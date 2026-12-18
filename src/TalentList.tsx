import { Description } from './RuleDescription'
import { useState } from 'react'
import { Medal, Power } from 'lucide-react'
import { Edit, Modal } from './ui'
import { toggleTalent, type Character } from './model'
import {active,effectSummary,talentInfo,talentNotes,type Talent} from './talentEffects'
import './talents.css'
export {talentInfo}

type Controls={c:Character;save:(c:Character)=>void;index:number}

export function TalentSwitch({c,save,index}:Controls){
  const [error,setError]=useState('')
  const entry=c.talents[index]
  if(!c.fourth?.autoTalents||!entry||entry.trait||entry.rank===0||talentInfo(entry.name)?.table) return null
  const on=active(c,entry)
  function toggle(){
    const next=toggleTalent(c,index)
    try{
      save(next)
      setError('')
    }catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить изменение.')}
  }
  return <>
    <button className="talent-switch" type="button" aria-pressed={on}
      aria-label={(on?'Отключить':'Активировать')+' · '+entry.name} title={effectSummary(entry)} onClick={toggle}>
      <Power size={16}/><span>{on?'Активен':'Включить'}</span>
    </button>
    {error&&<span className="error" role="alert">{error}</span>}
  </>
}

export function TalentCard({entry,fourth,close,preview=false,controls}:{controls?:Controls;entry:Talent;fourth:boolean;close:()=>void;preview?:boolean}){
  const book=fourth&&!entry.trait?talentInfo(entry.name):undefined
  const notes=book?talentNotes(entry):entry.notes
  return <Modal title={entry.name} close={close} wide>
    <div className="talent-card">
      <div className="item-heading"><Medal size={30}/><div>
        <b>{entry.trait?'Черта':book?.table?'Таблица':'Талант'}</b>
        {fourth&&!preview&&!book?.table&&' · Уровень '+(entry.rank??1)}
        {book&&!book.table&&' · Максимум — '+(book.max==='Нет'?'без ограничения':book.max)}
        {book&&<small>{book.en} · {book.book}{book.page&&', стр. '+book.page}</small>}
      </div></div>
      {controls?.c.fourth?.autoTalents&&!entry.trait&&!book?.table&&<div className="talent-action">
        <TalentSwitch {...controls}/><span>{effectSummary(entry)}</span>
      </div>}
      {book?.checks&&<div className="talent-checks"><b>Проверки</b><p>{book.checks}</p></div>}
      {book&&<Description text={book.description}/>}
      {notes&&<>{book&&<h3>Заметки персонажа</h3>}<p>{notes}</p></>}
      {!book&&!notes&&<p className="hint">Описание пока не добавлено.</p>}
    </div>
  </Modal>
}

export function TalentList({c,edit,save}:{c:Character;edit?:(i:number)=>void;save:Controls['save']}){
  const [view,setView]=useState<number>()
  const selected=view===undefined?undefined:c.talents[view]
  const entries=c.talents.map((t,i)=>({t,i,on:!!c.fourth?.autoTalents&&active(c,t)}))
  if(!edit) entries.sort((a,b)=>Number(b.on)-Number(a.on))
  return <>
    {entries.map(({t,i,on},position)=>!edit&&!on&&position>=6?null:
      <div className={'pack-row talent-row'+(on?' worn':'')} key={i}>
        <button className="talent-summary" aria-haspopup="dialog" onClick={()=>setView(i)}>
          <b>{t.name}{on&&<small>{effectSummary(t)}</small>}</b>
          {c.fourth&&<>{edit&&!c.fourth.autoTalents&&!t.trait&&<small>Талант</small>}<span>{t.trait?'Черта':'Ур. '+(t.rank??1)}</span></>}
        </button>
        <TalentSwitch c={c} save={save} index={i}/>
        {edit&&<Edit what={(t.trait?'черту':'талант')+' «'+t.name+'»'} onClick={()=>edit(i)}/>}
      </div>)}
    {selected&&view!==undefined&&<TalentCard entry={selected} fourth={!!c.fourth} controls={{c,save,index:view}} close={()=>setView(undefined)}/>}
  </>
}
