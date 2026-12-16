import { Ambitions } from './AmbitionPanel'
import { useState } from 'react'
import { Award, BookOpen, Plus, TrendingUp } from 'lucide-react'
import { type Character } from './model'
import { careerInfo } from './fourth'
import { advance, canSpecialize, choices, journal, kinds, modes, price, record, today, type Entry, type Mode, type Kind } from './experience'
import { Edit, field, Form, Modal, num, Panel, type SheetProps } from './ui'

type Props = Pick<SheetProps,'c'|'save'>
function Comment({ value }: { value?:string }) {
  return <label>Комментарий (необязательно)<textarea name="comment" maxLength={20000} defaultValue={value} placeholder="Например, за завершение главы" /></label>
}

function LogForm({c,save,index,close}:Props & {index:number;close:()=>void}) {
  const old = journal(c)[index]
  const fixed = old && ['advance','bonus'].includes(old.kind)
  const expense = index === -2 || old?.kind === 'expense'
  const title = old ? 'Изменить запись' : expense ? 'Записать расход' : 'Добавить опыт'
  return <Modal title={title} close={close}>
    <Form close={close} label={old ? 'Сохранить' : title} submit={form=>{
      const entry:Entry = { kind:old?.kind ?? (expense?'expense':'income'), title:old?.title ?? (expense?'Расход опыта':'Получение опыта'),
        date:field(form,'date'), amount:fixed ? old.amount : num(form,'amount'), comment:field(form,'comment') }
      save(record(c,entry,index))
    }}>
      {old && <p>{old.title}</p>}
      <div className="fields">
        <label>Опыт<input type="number" name="amount" required min={old?0:1} max={999999} defaultValue={old?.amount} readOnly={fixed} /></label>
        <label>Дата<input type="date" name="date" required defaultValue={old?.date ?? today()} /></label>
      </div>
      <Comment value={old?.comment}/>
    </Form>
  </Modal>
}

export function Experience({c,save,open}:Props & {open?:()=>void}) {
  const [index, edit] = useState<number>()
  const rows = journal(c)
  return <>
    <Panel title="Опыт" icon={Award} className="xp" action={<button className="quiet" onClick={()=>edit(-1)}><Plus/>Добавить опыт</button>}>
      <div className="xp-values">
        {[[c.xp-c.spentXP,'Свободно'],[c.spentXP,'Потрачено'],[c.xp,'Всего']].map(([value,label])=>
          <div key={label}><strong>{value.toLocaleString('ru-RU')}</strong><span>{label}</span></div>)}
      </div>
      {open && <button className="quiet xp-link" onClick={open}><BookOpen/>{c.fourth?'Прокачка и журнал':'Журнал опыта'}</button>}
    </Panel>
    {!open && c.fourth && <Ambitions c={c} save={save}/>}
    {!open && <Panel title="Журнал опыта" icon={BookOpen} className="xp-history"
      action={<button className="quiet" onClick={()=>edit(-2)}>Записать расход</button>}>
      {!rows.length && <p className="hint">Здесь будут начисления, расходы и бонусы мастера.</p>}
      {rows.map((entry,i)=>({entry,i})).reverse().sort((a,b)=>b.entry.date.localeCompare(a.entry.date)).map(({entry:e,i})=>
        <div className="entry" key={i}>
          <button className="description" onClick={()=>edit(i)}>
            <b>{e.title}</b><small>{e.date.split('-').reverse().join('.')}</small>
            {e.comment && <span>{e.comment}</span>}
          </button>
          <strong className={e.kind==='income'?'success':''}>{e.kind==='bonus'?'Бонус':(e.kind==='income'?'+':'−')+e.amount}</strong>
          <Edit what={'запись от '+e.date} onClick={()=>edit(i)} />
        </div>)}
    </Panel>}
    {index!==undefined && <LogForm {...{c,save,index}} close={()=>edit(undefined)}/>}
  </>
}

function Training({ c, save }:Props) {
  const [mode,setMode] = useState<Mode>('career')
  const [kind,setKind] = useState<Kind>('stat')
  const [name,select] = useState('')
  const [steps,setSteps] = useState('1')
  const [message,setMessage] = useState('')
  const { level } = careerInfo(c.fourth!.levelId)
  const options = choices(c,kind).filter(x=>mode==='bonus'||(mode==='career' ? x.career : !x.career))
  const item = options.find(x=>x.name===name) ?? options[0]
  const count = +steps
  const blocked = mode==='outside' && kind==='talent'
  const cost = !blocked && item && count>0 && count<=999 ? price(kind,item.level,count,mode) : 0
  const free = c.xp-c.spentXP
  const maxed = item?.max!==undefined && item.level+count>item.max
  const special = item && canSpecialize(kind,item)
  function reset() { select('');setSteps('1');setMessage('') }
  return <Panel title="Прокачка" icon={TrendingUp} className="training">
    <p className="hint">{level ? c.career+' · '+level.tier+'. '+level.name : 'Для карьерных повышений выберите ступень в профиле.'}</p>
    <div className="options">{(Object.keys(modes) as Mode[]).map(m=>
      <button key={m} aria-pressed={mode===m} onClick={()=>{setMode(m);reset()}}>{modes[m]}</button>)}</div>
    <div className="options">{(Object.keys(kinds) as Kind[]).map(k=>
      <button key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);reset()}}>{kinds[k]}</button>)}</div>
    <p className="hint">{blocked?'Для таланта вне карьеры пройдите особое обучение или выберите бонус мастера.':
      mode==='outside'?'С разрешения мастера. Стоимость удвоена.':
      mode==='training'?'После успешного обучения с наставником. Стоимость обычная. Оплату наставнику и неудачные попытки учитывайте отдельно.':
      mode==='bonus'?'Бесплатное повышение по решению мастера.':
      kind==='talent'?'Таланты текущей ступени.':'Доступно на текущей и предыдущих ступенях.'}</p>
    {!blocked && (item ? <form key={mode+kind+item.name} onSubmit={event=>{
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      try {
        const specialization = field(data,'special')
        const target = specialization ? item.name.split(' (')[0]+' ('+specialization+')' : item.name
        const updated = advance(c,kind,item,count,mode,field(data,'comment'),target)
        save(updated)
        const note = event.currentTarget.elements.namedItem('comment') as HTMLTextAreaElement
        note.value = ''
        select(target)
        setSteps('1')
        setMessage('Сохранено · '+updated.xpLog!.at(-1)!.title)
      } catch(e) { setMessage(e instanceof Error ? e.message : 'Не удалось сохранить повышение.') }
    }}>
      <label>Что повысить<select value={item.name} onChange={e=>{select(e.target.value);setMessage('')}}>
        {options.map(o=><option key={o.name} value={o.name}>{o.name} · {o.level} → {o.level+1}{o.max!==undefined?' (макс. '+o.max+')':''}</option>)}
      </select></label>
      {special && <label>Специализация (необязательно)<input name="special" placeholder="Уточнение в скобках" maxLength={Math.max(1,117-item.name.split(' (')[0].length)} /></label>}
      <div className="fields">
        <label>Число повышений<input type="number" min="1" max={999-item.level} value={steps} required onChange={e=>{setSteps(e.target.value);setMessage('')}}/></label>
        <div className="advance-cost">Повышения {item.level} → {item.level+count}<strong>{cost} опыта</strong></div>
      </div>
      <Comment/>
      {maxed && <p className="hint">Максимум таланта — {item.max}.{mode==='bonus'?' Бонус мастера превысит предел.':''}</p>}
      <p className={cost>free?'error':'hint'}>{cost>free?'Не хватает опыта — '+(cost-free):'Останется свободного опыта — '+(free-cost)}</p>
      <button className="primary full" disabled={cost>free || (maxed && mode!=='bonus')}>{mode==='bonus'?'Применить бонус':'Повысить за '+cost+' опыта'}</button>
    </form> : <p>Нет доступных повышений в этой категории.</p>)}
    {message && <p role="status">{message}</p>}
  </Panel>
}

export function Development(props:Props) {
  return <div className="development">
    {props.c.fourth && <Training {...props}/>}
    <div className="stack"><Experience {...props}/></div>
  </div>
}
