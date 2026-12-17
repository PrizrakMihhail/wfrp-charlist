import {useState} from 'react'
import {ArrowRightLeft,Check,Plus,Route} from 'lucide-react'
import {changeCareer,changePrice,destinations,paths,pathKeys,progress,type Path} from './career'
import {useContent} from './content'
import {kinds,type Kind} from './experience'
import {Panel,Modal,Form,field,type SheetProps} from './ui'
import {compareTransition,type PurchaseTarget} from './planner'
import './career.css'

type Props=Pick<SheetProps,'c'> & PurchaseTarget
export function CareerDialog({c,save,plan,state,close}:Props & {state:ReturnType<typeof progress>;close:()=>void}){
  const content=useContent()
  const available=pathKeys.filter(p=>destinations(state,p,content).length)
  const [path,setPath]=useState<Path>(available[0])
  const [group,setGroup]=useState('')
  const [jobId,setJob]=useState(0)
  const [rankId,setRank]=useState(0)
  const [gratis,setGratis]=useState(false)
  const options=destinations(state,path,content)
  const groups=[...new Set(options.map(x=>x.job.group))].sort((a,b)=>a.localeCompare(b,'ru'))
  const jobs=options.filter(x=>x.job.group===(group||groups[0]))
  const {job,ranks}=jobs.find(x=>x.job.id===jobId)??jobs[0]
  const rank=ranks.find(l=>l.id===rankId)??ranks[0]
  const {base,extra,total}=changePrice(state,path,job.group)
  const cost=gratis?0:total
  const left=c.xp-c.spentXP-cost
  const comparison=plan&&!gratis&&!state.complete&&compareTransition(c,state,path,job.group)
  return <Modal title={plan?'Запланировать переход':'Смена карьеры'} close={close} wide>
    <Form close={close} disabled={!plan&&left<0} label={plan?'Добавить в план':cost?'Перейти за '+cost+' опыта':'Перейти бесплатно'} submit={data=>{
      if(plan) return plan({kind:'transition',path,id:rank.id,free:gratis,comment:field(data,'comment')})
      save(changeCareer(c,path,rank.id,gratis,field(data,'comment'),content))
    }}>
      <label>Вариант перехода<select value={path} onChange={e=>{
        setPath(e.target.value as Path);setGroup('');setJob(0);setRank(0);setGratis(false)
      }}>{available.map(p=><option key={p} value={p}>{paths[p]}</option>)}</select></label>
      {path==='same'&&!state.complete&&state.level&&state.level.tier>1&&
        <p className="hint">После завершения текущей ступени можно с согласия ведущего перейти на такую же ступень другой карьеры своего класса.</p>}
      {path==='endeavour'&&<p className="hint">С согласия ведущего потратьте затею между приключениями. Доплаты за смену класса нет.</p>}
      {(path==='special'||path==='lateral')&&<p className="hint">Согласуйте переход и его обоснование с ведущим.</p>}
      <div className="fields">
        <label>Класс<select disabled={groups.length===1} value={job.group} onChange={e=>{setGroup(e.target.value);setJob(0);setRank(0)}}>
          {groups.map(g=><option key={g}>{g}</option>)}
        </select></label>
        <label>Карьера<select disabled={jobs.length===1} value={job.id} onChange={e=>{setJob(+e.target.value);setRank(0)}}>
          {jobs.map(({job:j})=><option key={j.id} value={j.id}>{j.name}</option>)}
        </select></label>
      </div>
      <label>Новая ступень<select disabled={ranks.length===1} value={rank.id} onChange={e=>setRank(+e.target.value)}>
        {ranks.map(l=><option key={l.id} value={l.id}>{l.tier}. {l.name} · {l.status}</option>)}
      </select></label>
      <details className="career-details"><summary>Навыки, таланты и имущество новой ступени</summary>
        <p>Навык заработка · {job.income}</p><p>Навыки · {rank.skills}</p><p>Таланты · {rank.talents}</p>
        <p>Имущество · {rank.equipment}</p><p className="hint">Имущество не добавляется автоматически.</p>
      </details>
      <div className="career-price">
        {state.level&&<span>{state.complete?'Ступень завершена':'Ступень не завершена'} · {gratis?'бесплатно':base+' опыта'+(extra?' + 100 за смену класса':'')}</span>}
        <strong className={left<0?'error':''}>{left<0?'Не хватает опыта · '+(-left):'Свободный опыт · '+(c.xp-c.spentXP)+' → '+left}</strong>
      </div>
      {comparison&&<p className="hint">Переход сейчас — {comparison.now} опыта. Если сначала завершить ступень, потребуется примерно {comparison.total} на повышения и {comparison.after} на переход. Всего {comparison.combined} опыта.</p>}
      {total>0&&<label><input type="checkbox" checked={gratis} onChange={e=>setGratis(e.target.checked)}/>Бесплатно</label>}
      <label>Комментарий (необязательно)<textarea name="comment" maxLength={20000}/></label>
    </Form>
  </Modal>
}

export function CareerPanel(props:Props & {train:(kind:Kind,name:string)=>void}){
  const {c,plan,train}=props
  const [changing,setChanging]=useState(false)
  const state=progress(c)
  const {career,level,target,stats,skills,talents,statCount,skillCount,talentCount,complete,ranks}=state
  const history=c.xpLog?.filter(e=>e.transition)
  function section(kind:Kind,count:number,required:number){
    const rows=kind==='stat'?stats:kind==='skill'?skills:talents
    const goal=kind==='talent'?1:target
    return <section className="career-section">
      <h3>{kinds[kind]} <span>{count} из {required}{count>=required&&<Check size={16}/>}</span></h3>
      <div>{rows.map(x=><button type="button" key={x.name} onClick={()=>train(kind,x.name)}
        className={x.level>=goal?'met':''} aria-label={'Повысить · '+x.name+' · '+x.level+' из '+goal}>
        <span>{x.name}</span><b>{x.level} / {goal}</b><Plus size={14}/>
      </button>)}</div>
    </section>
  }
  return <Panel title={plan?'Карьера по плану':'Карьерный путь'} icon={Route} className="career-panel">
    {career&&level?<><h3>{career.name}</h3>
      <p className="hint">{career.group} · {level.status}</p>
      <ol>{[1,2,3,4].map(tier=><li key={tier} aria-current={tier===level.tier?'step':undefined}>
        <b>{tier}</b><span>{tier===level.tier?level.name:ranks.filter(l=>l.tier===tier).map(l=>l.name).join(' / ')}</span>
      </li>)}</ol>
      <p>Заработок · <b>{career.income||'—'}</b></p>
      <div className="career-price"><strong>{complete?'Ступень завершена':'Ступень не завершена'}</strong>
        <span>Обычный переход · {complete?100:200} опыта</span></div>
    </>:<p>Для расчёта прогресса выберите карьеру из справочника.</p>}
    {!plan&&<button className="outline full" onClick={()=>setChanging(true)}><ArrowRightLeft/>{level?'Сменить карьеру или ступень':'Выбрать карьеру'}</button>}
    {!plan&&!!history?.length&&<details className="career-details"><summary>История переходов · {history.length}</summary>
      {history.map((e,i)=><p key={i}>{e.date} · {e.title}</p>)}</details>}
    {level&&<>
      <p className="hint">Для завершения нужно по {target} повышений во всех карьерных характеристиках и любых восьми навыках, а также один талант этой ступени. {plan?'Нажмите на строку, чтобы добавить повышение в план.':'Нажмите на строку для прокачки.'}</p>
      {section('stat',statCount,stats.length)}
      {section('skill',skillCount,8)}
      {section('talent',talentCount,1)}
    </>}
    {changing&&<CareerDialog {...props} state={state} close={()=>setChanging(false)}/>}
  </Panel>
}
