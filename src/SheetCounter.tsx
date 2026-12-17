import {useState} from 'react'
import {resourceLimits,type Character} from './model'
import {changeQuantity} from './InventoryList'
import type {SheetProps} from './ui'
import './sheetCounter.css'

export const labels={wounds:'Здоровье',fortune:'Удача',resolve:'Решимость',advantage:'Преимущество',corruption:'Скверна',fate:'Судьба',resilience:'Упорство'}
type Resource=keyof typeof labels
function maximum(c:Character,key:Resource){
  if(key==='wounds') return c.maxWounds
  if(key==='fortune'||key==='resolve') return resourceLimits(c)[key]
  return 999
}
export function changeResource(c:Character,key:Resource,value:number){
  if(!Number.isInteger(value)||value<0||value>maximum(c,key)) throw new Error('Проверьте значение показателя.')
  const next=key==='wounds'||key==='fortune'||key==='fate'?{...c,[key]:value}:{...c,fourth:{...c.fourth!,[key]:value}}
  const limits=resourceLimits(next)
  if(key==='fate') next.fortune=Math.min(next.fortune,limits.fortune)
  if(key==='resilience') next.fourth!.resolve=Math.min(next.fourth!.resolve,limits.resolve)
  return next
}

type Props=Pick<SheetProps,'c'|'save'> & ({resource:Resource;index?:never}|{index:number;resource?:never})
export function SheetCounter({c,save,index,resource}:Props){
  const [draft,setDraft]=useState<string>()
  const [error,setError]=useState('')
  const name=resource?labels[resource]:'Количество · '+c.items[index!].name
  const value=resource?(resource==='wounds'||resource==='fortune'||resource==='fate'?c[resource]:c.fourth![resource]):c.items[index!].quantity
  const max=resource?maximum(c,resource):999999
  const suffix=resource==='wounds'||resource==='fortune'||resource==='resolve'?' / '+max:''
  function commit(n:number){
    setDraft(undefined)
    setError('')
    if(n===value) return
    if(!Number.isInteger(n)||n<0||n>max) return setError('От 0 до '+max)
    try {
      const next=resource?changeResource(c,resource,n):changeQuantity(c,index!,n)
      if(next.fortune<c.fortune&&resource==='fate'&&!window.confirm('Удача снизится до '+next.fortune+'. Продолжить?')) return
      if(resource==='resilience'&&next.fourth!.resolve<c.fourth!.resolve&&!window.confirm('Решимость снизится до '+next.fourth!.resolve+'. Продолжить?')) return
      save(next)
    }catch{setError('Не удалось сохранить')}
  }
  return <span className="sheet-counter">
    <button aria-label={name+' −1'} disabled={!value} onClick={()=>commit(value-1)}>−</button>
    <input aria-label={name} type="text" inputMode="numeric" value={draft??String(value)}
      style={{width:Math.max(3,(draft??String(value)).length+1)+'ch'}}
      onFocus={e=>e.currentTarget.select()} onChange={e=>{if(/^\d{0,6}$/.test(e.target.value))setDraft(e.target.value)}}
      onBlur={()=>commit(draft?Number(draft):value)}
      onKeyDown={e=>{
        if(e.key==='Escape'){setDraft(undefined);setError('');e.currentTarget.select()}
        if(e.key==='Enter') e.currentTarget.blur()
      }}/>
    <span className="counter-print">{value}</span>{suffix}
    <button aria-label={name+' +1'} disabled={value>=max} onClick={()=>commit(value+1)}>+</button>
    {error&&<small role="alert">{error}</small>}
  </span>
}
