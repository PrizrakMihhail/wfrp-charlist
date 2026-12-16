import {useContent} from './content'
import {useState} from 'react'
import {Dices} from 'lucide-react'
import {portion,startingSets} from './startingGear'

function Quantity({raw,id}:{raw:string;id:string}){
  const {name,count,dice}=portion(raw)
  const roll=()=>String(Array.from({length:dice},()=>Math.floor(Math.random()*10)+1).reduce((a,b)=>a+b,0))
  const [value,set]=useState(()=>dice?roll():'')
  if(!dice&&count!=='несколько') return null
  return <div className="gear-quantity">
    <input type="number" aria-label={'Количество · '+name} min={dice||1} max={dice?dice*10:999999}
      name={id+'-qty'} value={value} onChange={e=>set(e.target.value)} placeholder="Шт."/>
    {!!dice&&<button type="button" className="icon" aria-label={'Перебросить · '+name} onClick={()=>set(roll())}><Dices size={17}/></button>}
  </div>
}

export function StartingGearFields({levelId}:{levelId:number}){
  const sets=startingSets(levelId,useContent())
  return <section className="starting-gear">
    <h3>Стартовое имущество</h3>
    <p className="hint">{sets.length?'Вещи появятся в инвентаре. Случайные количества уже определены, их можно изменить.':'Для своей карьеры добавьте вещи в инвентаре после создания.'}</p>
    {sets.map(set=><div key={set.id}>
      <h4>{set.title}</h4>
      {!set.rows.length&&<p className="hint">Дополнительное имущество не указано.</p>}
      <ul>{set.rows.map(({key,label,options,custom})=><li key={key}>
        {custom?<label>{label}<input name={key} maxLength={90} placeholder="Укажите ремесло"/></label>:
          options.length>1&&options.length<=3?<fieldset className="gear-options">
            <legend>Выберите один вариант</legend>
            {options.map(name=><label key={name}><input type="radio" name={key} value={name}/>{name}</label>)}
            <label><input type="radio" name={key} value="" defaultChecked/>Не выбрано</label>
          </fieldset>:options.length>3?<label>{label}
            <select name={key} defaultValue=""><option value="">Не выбрано</option>
              {options.map((name,i)=><option key={i}>{name}</option>)}
            </select></label>:<><span>{label}</span><Quantity id={key} raw={label}/></>}
      </li>)}</ul>
    </div>)}
  </section>
}
