import {CareerPanel} from './CareerPanel'
import { Ambitions } from './AmbitionPanel'
import { useId, useMemo, useState } from 'react'
import { progress, changePrice } from './career'
import { Award, BookOpen, Plus, TrendingUp } from 'lucide-react'
import { type Character } from './model'
import { careerInfo } from './fourth'
import { advance, canSpecialize, choices, journal, kinds, modes, price, record, sourceText, talentMax, today, type Entry, type Mode, type Kind } from './experience'
import { talentInfo } from './talentEffects'
import { costDetails,type PurchaseTarget } from './planner'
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
      const entry:Entry = { ...old, kind:old?.kind ?? (expense?'expense':'income'), title:old?.title ?? (expense?'Расход опыта':'Получение опыта'),
        date:field(form,'date'), amount:fixed ? old.amount : num(form,'amount'), comment:field(form,'comment') }
      save(record(c,entry,index))
    }}>
      {old && <p>{old.title}</p>}
      <div className="fields">
        <label>Опыт<input type="number" name="amount" required min={old?0:1} max={999999} defaultValue={old?.amount} readOnly={fixed} /></label>
        <label>Дата<input type="date" name="date" required defaultValue={old?.date ?? today()} /></label>
      </div>
      {old?.standardCost!==undefined?<label>Обоснование цены<textarea name="comment" required maxLength={20000} defaultValue={old.comment}/></label>:<Comment value={old?.comment}/>}
    </Form>
  </Modal>
}

function CareerHint({c}:{c:Character}) {
  const state=useMemo(()=>progress(c),[c])
  const [visible,show]=useState(false)
  const id=useId()
  if(!state.complete||!state.level||!state.career) return null
  const next=state.level.tier+1
  if(!state.ranks.some(l=>l.tier===next)) return null
  const cost=changePrice(state,'next',state.career.group).total
  const missing=cost-(c.xp-c.spentXP)
  return <div className="career-hint" onMouseLeave={()=>show(false)}>
    <button type="button" aria-describedby={id} onMouseEnter={()=>show(true)}
      onFocus={()=>show(true)} onBlur={()=>show(false)} onClick={e=>{e.currentTarget.focus();show(true)}}
      onKeyDown={e=>{if(e.key==='Escape') show(false)}}>
      <TrendingUp/>Ступень завершена
    </button>
    <div role="tooltip" id={id} hidden={!visible}>
      Все требования текущей ступени карьеры «{state.career.name}» выполнены.
      Можно перейти на {next}-ю ступень за {cost} опыта в разделе «Прокачка».
      {missing>0&&' Для перехода не хватает '+missing+' опыта.'}
    </div>
  </div>
}

export function Experience({c,save,open}:Props & {open?:()=>void}) {
  const [index, edit] = useState<number>()
  const [training,setTraining]=useState(false)
  const rows = journal(c)
  return <>
    <Panel title="Опыт" icon={Award} className="xp" action={<button className="quiet" onClick={()=>edit(-1)}><Plus/>Добавить опыт</button>}>
      <div className="xp-values">
        {[[c.xp-c.spentXP,'Свободно'],[c.spentXP,'Потрачено'],[c.xp,'Всего']].map(([value,label])=>
          <div key={label}><strong>{value.toLocaleString('ru-RU')}</strong><span>{label}</span></div>)}
      </div>
      {open&&c.fourth&&<CareerHint c={c}/>}
      <div className="xp-actions">
        {c.fourth&&<button className="primary" onClick={()=>setTraining(true)}><TrendingUp/>Прокачка</button>}
        {open&&<button className="quiet" onClick={open}><BookOpen/>{c.fourth?'Карьера и журнал':'Журнал опыта'}</button>}
      </div>
    </Panel>
    {training&&<Training c={c} save={save} close={()=>setTraining(false)}/>}
    {!open && c.fourth && <Ambitions c={c} save={save}/>}
    {!open && <Panel title="Журнал опыта" icon={BookOpen} className="xp-history"
      action={<button className="quiet" onClick={()=>edit(-2)}>Записать расход</button>}>
      {!rows.length && <p className="hint">Здесь будут начисления, расходы и бесплатные повышения.</p>}
      {rows.map((entry,i)=>({entry,i})).reverse().sort((a,b)=>b.entry.date.localeCompare(a.entry.date)).map(({entry:e,i})=>
        <div className="entry" key={i}>
          <button className="description" onClick={()=>edit(i)}>
            <b>{e.title}</b><small>{e.date.split('-').reverse().join('.')}</small>
            {c.fourth&&sourceText(e)&&<small>{sourceText(e)}</small>}
            {e.comment && <span>{e.comment}</span>}
          </button>
          <strong className={e.kind==='income'?'success':''}>{e.kind==='bonus'?'Бесплатно':(e.kind==='income'?'+':'−')+e.amount}</strong>
          <Edit what={'запись от '+e.date} onClick={()=>edit(i)} />
        </div>)}
    </Panel>}
    {index!==undefined && <LogForm {...{c,save,index}} close={()=>edit(undefined)}/>}
  </>
}

export function Training({c,save,plan,close,initial}:PurchaseTarget & {c:Character;close:()=>void;initial?:{kind:Kind;name:string}}) {
  const [gratis,setGratis]=useState(false)
  const [mode,setMode] = useState<Mode>(c.fourth?.levelId?'career':'outside')
  const [kind,setKind] = useState<Kind>(initial?.kind??'stat')
  const [name,select] = useState(initial?.name??'')
  const [specialization,setSpecialization] = useState('')
  const [steps,setSteps] = useState('1')
  const [message,setMessage] = useState('')
  const { level } = careerInfo(c.fourth!.levelId)
  const options = choices(c,kind).filter(x=>mode==='career' ? x.career : !x.career)
  const item = options.find(x=>x.name===name) ?? options[0]
  const count = +steps
  const blocked = !gratis && mode==='outside' && kind==='talent'
  const special = item && canSpecialize(kind,item)
  const target = special && specialization.trim() ? item.name.split(' (')[0]+' ('+specialization.trim()+')' : item?.name??''
  const cost = !blocked && item && count>0 && count<=999 ? price(kind,item.level,count,gratis?'bonus':mode,target) : 0
  const free = c.xp-c.spentXP
  const maximum = kind==='talent'?talentMax(c,target):item?.max
  const maxed = maximum!==undefined && item.level+count>maximum
  function reset() { select('');setSpecialization('');setSteps('1');setMessage('') }
  return <Modal title={plan?'Запланировать повышение':'Прокачка'} close={close} wide><div className="training">
    <p className="hint">{level ? c.career+' · '+level.tier+'. '+level.name : 'Для карьерных повышений выберите ступень в карьерном пути.'}</p>
    <div className="options">{(Object.keys(modes) as Mode[]).filter(m=>m!=='bonus').map(m=>
      <button key={m} aria-pressed={mode===m} onClick={()=>{setMode(m);reset()}}>{modes[m]}</button>)}</div>
    <div className="options">{(Object.keys(kinds) as Kind[]).map(k=>
      <button key={k} aria-pressed={kind===k} onClick={()=>{setKind(k);reset()}}>{kinds[k]}</button>)}</div>
    <label><input type="checkbox" checked={gratis} onChange={e=>{setGratis(e.target.checked);setMessage('')}}/>Бесплатно</label>
    <p className="hint">{gratis?'Опыт не спишется. Причину можно указать в комментарии.':blocked?'Для таланта вне карьеры выберите обучение или отметьте «Бесплатно».':
      mode==='outside'?'С разрешения мастера. Стоимость удвоена.':
      mode==='training'?'После успешного обучения с наставником. Стоимость обычная. Оплату наставнику и неудачные попытки учитывайте отдельно.':
      kind==='talent'?'Таланты текущей ступени.':'Доступно на текущей и предыдущих ступенях.'}</p>
    {!blocked && (item ? <form key={mode+kind+item.name} onSubmit={event=>{
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      try {
        if(plan){
          plan({kind,name:item.name,target,steps:count,mode:gratis?'bonus':mode,comment:field(data,'comment')})
          close()
          return
        }
        const updated = advance(c,kind,item,count,gratis?'bonus':mode,field(data,'comment'),target)
        save(updated)
        const note = event.currentTarget.elements.namedItem('comment') as HTMLTextAreaElement
        note.value = ''
        select(target)
        setSpecialization('')
        setSteps('1')
        setMessage('Сохранено · '+updated.xpLog!.at(-1)!.title)
      } catch(e) { setMessage(e instanceof Error ? e.message : 'Не удалось сохранить повышение.') }
    }}>
      <label>Что повысить<select value={item.name} onChange={e=>{select(e.target.value);setSpecialization('');setMessage('')}}>
        {options.map(o=><option key={o.name} value={o.name}>{o.name} · {o.level} → {o.level+1}{o.max!==undefined?' (макс. '+o.max+')':''}</option>)}
      </select></label>
      {special && <label>Специализация (необязательно)<input name="special" value={specialization} onChange={e=>setSpecialization(e.target.value)} placeholder="Уточнение в скобках" maxLength={Math.max(1,117-item.name.split(' (')[0].length)} /></label>}
      {kind==='talent'&&talentInfo(target)?.id===69&&!maxed&&<p className="hint">
        {maximum===undefined?'Максимум равен числу заклинаний выбранной школы. Укажите Нургла, Слаанеша или Тзинча для расчёта.':'Максимум по числу заклинаний школы — '+maximum+'.'}
      </p>}
      <div className="fields">
        <label>Число повышений<input type="number" min="1" max={999-item.level} value={steps} required onChange={e=>{setSteps(e.target.value);setMessage('')}}/></label>
        <div className="advance-cost">Повышения {item.level} → {item.level+count}<strong>{cost} опыта</strong></div>
      </div>
      {plan&&!gratis&&count>0&&count<=999&&<p className="hint">Расчёт · {costDetails(kind,item.level,count,mode,target)} = {cost} опыта</p>}
      <Comment/>
      {maxed && <p className="hint">Максимум таланта — {maximum}.{gratis?' Бесплатное повышение превысит предел.':''}</p>}
      <p className={cost>free?'error':'hint'}>{cost>free?'Не хватает опыта — '+(cost-free):'Останется свободного опыта — '+(free-cost)}</p>
      <button className="primary full" disabled={(!plan&&cost>free) || (maxed && !gratis)}>{plan?'Добавить в план':gratis?'Повысить бесплатно':'Повысить за '+cost+' опыта'}</button>
    </form> : <p>Нет доступных повышений в этой категории.</p>)}
    {message && <p role="status">{message}</p>}
    <button className="outline full" onClick={close}>{plan?'Отмена':'Готово'}</button>
  </div></Modal>
}

export function Development(props:Props) {
  const [initial,setInitial]=useState<{kind:Kind;name:string}>()
  return <div className="development">
    {props.c.fourth && <CareerPanel {...props} train={(kind,name)=>setInitial({kind,name})}/>}
    {initial&&<Training {...props} initial={initial} close={()=>setInitial(undefined)}/>}
    <div className="stack"><Experience {...props}/></div>
  </div>
}
