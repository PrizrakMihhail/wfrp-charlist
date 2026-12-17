import {useMemo,useState} from 'react'
import {ArrowDown,ArrowUp,ArrowRightLeft,ClipboardList,Coins,Plus,Trash2} from 'lucide-react'
import {CareerDialog,CareerPanel} from './CareerPanel'
import {Training} from './Development'
import {paths,progress} from './career'
import {careerInfo} from './fourth'
import {useContent} from './content'
import {sourceText,type Kind} from './experience'
import {applyPlan,compareTransition,planSchema,previewPlan,type PlanStep} from './planner'
import {field,Form,Modal,num,Panel,type SheetProps} from './ui'
import './planner.css'

type Props=Pick<SheetProps,'c'|'save'> & {owner:string;close:()=>void;done:()=>void}
type Dialog='training'|'career'|'clear'|'apply'|number
const format=(n:number)=>n.toLocaleString('ru-RU')
function readDraft(key:string){
  try{
    const stored=typeof window!=='undefined'&&window.localStorage.getItem(key)
    return {steps:stored?planSchema.parse(JSON.parse(stored)):[],warning:''}
  }catch{
    return {steps:[],warning:'Не удалось загрузить черновик из браузера.'}
  }
}
function stepTitle(step:PlanStep){
  return step.kind==='transition'?paths[step.path]+' · '+(careerInfo(step.id).level?.name??'Неизвестная ступень'):step.target+' +'+step.steps
}

function PriceDialog({step,standard,change,close}:{
  step:PlanStep;standard:number;change:(step:PlanStep)=>void;close:()=>void
}){
  const [custom,setCustom]=useState(step.customCost!==undefined)
  return <Modal title="Цена и комментарий" close={close}>
    <Form close={close} submit={data=>{
      const comment=field(data,'comment')
      if(custom&&!comment) throw new Error('Поясните изменение цены.')
      change({...step,comment,customCost:custom?num(data,'amount'):undefined})
    }}>
      <p>{stepTitle(step)} · {standard} опыта</p>
      {(standard>0||step.customCost!==undefined)&&<label><input type="checkbox" checked={custom} onChange={e=>setCustom(e.target.checked)}/>Цена согласована с ведущим</label>}
      {custom&&<label>Цена за весь шаг<input type="number" inputMode="numeric" name="amount" required min="0" max="999999" defaultValue={step.customCost??standard}/></label>}
      <label>{custom?'Обоснование цены':'Комментарий (необязательно)'}
        <textarea name="comment" maxLength={20000} required={custom} defaultValue={step.comment}/>
      </label>
    </Form>
  </Modal>
}

export function PlannerPage({c,owner,close,done,save}:Props){
  const content=useContent()
  const key='wfrp4.plan.'+(owner||'local')+'.'+c.id
  const [{steps,warning},setDraft]=useState(()=>readDraft(key))
  const [dialog,show]=useState<Dialog>()
  const [initial,setInitial]=useState<{kind:Kind;name:string}>()
  const {projected,rows,total,left,error:invalid}=useMemo(()=>previewPlan(c,steps,content),[c,steps,content])
  const state=useMemo(()=>progress(projected),[projected])
  const before=useMemo(()=>progress(c),[c])
  const comparison=state.career&&!state.complete&&compareTransition(projected,state,'next',state.career.group)
  const hide=()=>show(undefined)
  function update(next:PlanStep[]){
    let warning=''
    try {
      if(next.length) localStorage.setItem(key,JSON.stringify(next))
      else localStorage.removeItem(key)
    }catch{warning='Не удалось обновить черновик в браузере. Изменения доступны только на этой странице.'}
    setDraft({steps:next,warning})
  }
  function append(step:PlanStep){
    if(invalid) throw new Error('Сначала исправьте шаг '+(rows.length+1)+'.')
    if(!planSchema.safeParse([step]).success) throw new Error('Проверьте параметры шага.')
    const result=previewPlan(projected,[step],content)
    if(result.error) throw new Error(result.error)
    update([...steps,step])
  }
  function train(kind?:Kind,name?:string){
    setInitial(kind&&name?{kind,name}:undefined)
    show('training')
  }
  function move(index:number,to:number){
    const next=[...steps]
    next.splice(to,0,...next.splice(index,1))
    update(next)
  }
  function confirm(){
    const result=applyPlan(c,steps,content)
    if(result.spentXP-c.spentXP!==total) throw new Error('Стоимость изменилась. Проверьте план ещё раз.')
    save(result)
    update([])
    done()
  }
  const editable=typeof dialog==='number'?rows[dialog]:undefined
  return <div className="container planner">
    <div className="planner-heading">
      <button className="outline" onClick={close}>← К персонажу</button>
      <span>{c.name} · {c.career||'Без карьеры'}{before.level&&' · '+before.level.tier+'. '+before.level.name}</span>
    </div>
    <h1>Планировщик прокачки</h1>
    <p className="hint">{warning||'Черновик сохраняется в этом браузере. Опыт и лист изменятся только после подтверждения.'}</p>
    <div className="planner-columns">
      <div className="plan-stack">
        <Panel title="План покупок" icon={ClipboardList} className="plan-draft"
          action={!!steps.length&&<button className="quiet" onClick={()=>show('clear')}>Очистить</button>}>
          <div className="plan-budget" aria-live="polite">
            <div>Свободно<b>{format(c.xp-c.spentXP)}</b></div>
            <div>Стоимость<b>{invalid?'—':format(total)}</b></div>
            <div className={!invalid&&left<0?'error':''}>{!invalid&&left<0?'Не хватает':'Останется'}<b>{invalid?'—':format(Math.abs(left))}</b></div>
          </div>
          <div className="plan-actions">
            <button className="primary" onClick={()=>train()} disabled={!!invalid}><Plus/>Повышение</button>
            <button className="outline" onClick={()=>show('career')} disabled={!!invalid}><ArrowRightLeft/>{state.level?'Смена карьеры':'Выбор карьеры'}</button>
          </div>
          {!steps.length&&<p className="hint">Добавьте повышение или переход. Можно выбрать характеристику, навык или талант прямо в разделе «Карьера по плану».</p>}
          <ol className="plan-steps">
            {steps.map((step,i)=>{
              const row=rows[i]
              const previous=i?rows[i-1]?.complete:before.complete
              return <li key={i}>
                <div className="plan-title"><b>{i+1}. {row?.entry.title??stepTitle(step)}</b>
                  {row&&<strong>{format(row.entry.amount)} опыта</strong>}</div>
                {row?<><small>{sourceText(row.entry)}</small>
                  <small>Расчёт · {row.details} · {row.balance<0?'Не хватает '+format(-row.balance):'Остаток '+format(row.balance)}</small>
                  {row.readiness&&<small>{row.readiness}</small>}
                  {step.comment&&<p>{step.comment}</p>}
                  {row.complete&&!previous&&<b className="plan-ready">Ступень завершена</b>}
                </>:<p className="error">{i===rows.length?invalid:'Сначала исправьте шаг '+(rows.length+1)+'.'}</p>}
                <div className="plan-controls">
                  {row&&<button className="quiet" onClick={()=>show(i)}><Coins/>Цена и комментарий</button>}
                  <button className="icon" aria-label={'Шаг '+(i+1)+' выше'} onClick={()=>move(i,i-1)} disabled={!i}><ArrowUp/></button>
                  <button className="icon" aria-label={'Шаг '+(i+1)+' ниже'} onClick={()=>move(i,i+1)} disabled={i===steps.length-1}><ArrowDown/></button>
                  <button className="icon danger" aria-label={'Удалить шаг '+(i+1)} onClick={()=>update(steps.filter((_,n)=>n!==i))}><Trash2/></button>
                </div>
              </li>
            })}
          </ol>
          {!!steps.length&&<button className="primary full" disabled={!!invalid||left<0} onClick={()=>show('apply')}>Применить план</button>}
        </Panel>
        {comparison&&<Panel title="До завершения ступени" icon={Coins}>
          <div className="plan-compare">
            <span>Обычный переход сейчас</span><b>{format(comparison.now)}</b>
            <span>Недостающие повышения</span><b>{format(comparison.total)}</b>
            <span>Переход после завершения</span><b>{format(comparison.after)}</b>
            <strong>Повышения и переход</strong><strong>{format(comparison.combined)} опыта</strong>
          </div>
          <details className="career-details"><summary>Как рассчитана стоимость</summary>
            <p>Один из вариантов по обычным ценам для последней ступени в плане. В план эти повышения не добавлены.</p>
            {comparison.missing.map((x,i)=><div className="plan-title" key={i}><span>{x.name} +{x.steps}</span><b>{x.cost}</b></div>)}
          </details>
        </Panel>}
      </div>
      <CareerPanel c={projected} plan={append} train={train}/>
    </div>
    {dialog==='training'&&<Training c={projected} initial={initial} plan={append} close={hide}/>}
    {dialog==='career'&&<CareerDialog c={projected} state={state} plan={append} close={hide}/>}
    {typeof dialog==='number'&&editable&&<PriceDialog step={steps[dialog]} close={hide}
      standard={editable.entry.standardCost??editable.entry.amount} change={step=>update(steps.map((s,i)=>i===dialog?step:s))}/>}
    {dialog==='clear'&&<Modal title="Очистить план?" close={hide}>
      <Form label="Очистить" close={hide} danger submit={()=>update([])}><p>Все шаги черновика будут удалены. Персонаж не изменится.</p></Form>
    </Modal>}
    {dialog==='apply'&&<Modal title="Применить план?" close={hide}>
      <Form close={hide} label="Подтвердить" submit={confirm} disabled={!!invalid||left<0}>
        <p>{c.name} · Шагов в плане — {steps.length}. В журнал будут добавлены все покупки по порядку.</p>
        <div className="career-price"><span>Стоимость · {format(total)} опыта</span><strong>Останется · {format(left)}</strong></div>
        {state.level&&<p>Итоговая карьера · {projected.career} · {state.level.tier}. {state.level.name}</p>}
      </Form>
    </Modal>}
  </div>
}
