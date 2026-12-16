import {useState} from 'react'
import {createPortal} from 'react-dom'
import {combinedFeatures,damageText,gear,reachText,selectedAmmo,withAmmo,type Item} from './gear'
import {Qualities} from './Qualities'
import {field,Form,Modal,type SheetProps} from './ui'

type Props=Pick<SheetProps,'c'|'save'> & {index:number}

export function AmmoSelect({c,index,preview=false}:Omit<Props,'save'>&{preview?:boolean}){
  const item=c.items[index]&&gear(c.items[index])
  const stacks=c.items.map((row,i)=>({stack:gear(row),i}))
    .filter(({stack,i})=>index!==i&&stack.category==='ammo'&&stack.quantity>0&&!stack.broken)
  const [slot,setSlot]=useState(()=>stacks.find(({stack})=>item?.ammoRef&&stack.ammoId===item.ammoRef)?.i??-1)
  const ammo=stacks.find(({i})=>i===slot)?.stack
  return <>
    <label>Боеприпасы из инвентаря
      <select name="ammo" value={slot<0?'':slot} onChange={e=>setSlot(e.target.value===''?-1:Number(e.target.value))}>
        <option value="">Без боеприпасов</option>
        {stacks.map(({stack,i})=><option key={i} value={i}>
          {stack.name} · №{i+1} · {stack.quantity} шт.{stack.type?' · '+stack.type:''}
        </option>)}
      </select>
    </label>
    {!stacks.length&&<p className="hint">Добавьте в инвентарь предмет категории «Боеприпасы». Пустые и сломанные записи недоступны.</p>}
    {ammo&&<div className="ammo-info">
      <b>Урон {ammo.damage||'без изменений'} · Дальность {ammo.reach||'без изменений'}</b>
      {ammo.features&&<div><Qualities text={ammo.features}/></div>}
    </div>}
    {preview&&item&&<div className="ammo-info">
      <b>Итог · Урон {damageText(c,item,ammo??null)} · Дальность {reachText(c,item,ammo??null)||'—'}</b>
      <div><Qualities text={combinedFeatures(item,ammo)||'—'}/></div>
    </div>}
  </>
}

export function AmmoButton({c,save,index}:Props){
  const [open,setOpen]=useState(false)
  const item=gear(c.items[index])
  if(!c.fourth||item.category!=='ranged') return null
  const ammo=selectedAmmo(c,item)
  const close=()=>setOpen(false)
  return <>
    <button className="ammo-button" type="button" disabled={item.broken} aria-haspopup="dialog"
      aria-label={'Боеприпасы · '+item.name} onClick={()=>setOpen(true)}>
      {ammo?ammo.name+' × '+ammo.quantity:'Выбрать боеприпасы'}
    </button>
    {ammo&&<span className="ammo-print">{ammo.name} × {ammo.quantity}</span>}
    {open&&createPortal(<Modal title={'Боеприпасы · '+item.name} close={close}>
      <Form close={close} label="Применить" submit={data=>save(withAmmo(c,index,field(data,'ammo')))}>
        <AmmoSelect c={c} index={index} preview/>
      </Form>
    </Modal>,document.body)}
  </>
}
