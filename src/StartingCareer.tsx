import {useState} from 'react'
import {defaults,useContent} from './content'
import {Pick,readPick,readSkill} from './CustomAncestry'
import {record,talentMax,today} from './experience'
import {catalogue4,splitSkills} from './fourth'
import {recalc,resourceLimits,type Character,type Skill} from './model'
import {firstLevel} from './startingGear'
import {field,Form,Modal,num} from './ui'

const norm=(s:string)=>s.toLowerCase().replaceAll('ё','е').trim()
function slots(c:Character){
  const first=firstLevel(c.fourth!.levelId)
  return {first,skills:first?splitSkills(first.skills):Array<string>(8).fill(''),
    talents:first?splitSkills(first.talents):[]}
}
function alternatives(name:string){
  return name.match(/^.+ \((.+ или .+)\)$/)?.[1].split(/, | или /)
}
function specialize(name:string,spec:string){
  const options=alternatives(name)
  if(!options&&!name.endsWith(' (на выбор)')) return name
  if(!spec||options&&!options.includes(spec)) return ''
  return name.split(' (')[0]+' ('+spec+')'
}

export function finishCareer(c:Character,data:FormData,gaps:string[],content=defaults){
  const {first,skills:slotsList,talents:options}=slots(c)
  const skills=[...c.skills],talents=[...c.talents]
  const log:string[]=[]
  const used=new Set<string>()
  let spent=0,total=0
  slotsList.forEach((slot,i)=>{
    const level=num(data,'points'+i)
    if(!Number.isInteger(level)||level<0||level>10) throw new Error('На один навык можно потратить от 0 до 10 шагов.')
    total+=level
    if(!level) return
    let skill:Skill|undefined
    if(first){
      const name=specialize(slot,field(data,'special'+i))
      const base=catalogue4.find(s=>s.name===slot.split(' (')[0])
      if(name&&base) skill={...base,name,level}
    }else skill=readSkill(data,'jobSkill'+i,level,gaps,content)
    if(!skill){gaps.push('Не выбран навык или специализация · '+(slot||'№'+(i+1)));return}
    const key=norm(skill.name)
    if(used.has(key)) throw new Error('Навык повторяется · '+skill.name)
    used.add(key)
    const index=skills.findIndex(s=>norm(s.name)===key)
    if(index>=0) skills[index]={...skills[index],level:skills[index].level+level}
    else skills.push(skill)
    spent+=level
    log.push(skill.name+' +'+level)
  })
  if(total>40) throw new Error('На карьерные навыки доступно только 40 шагов.')
  if(spent<40) gaps.push('Карьерные навыки · распределено '+spent+' из 40')
  const choice=field(data,'jobTalent')
  if(first&&choice&&!options.includes(choice)) throw new Error('Выберите талант первой ступени.')
  const name=first?specialize(choice,field(data,'jobSpec')):readPick(data,'jobTalent',false,gaps,content)
  if(!name) gaps.push('Не выбран карьерный талант или его специализация')
  else {
    const index=talents.findIndex(t=>!t.trait&&norm(t.name)===norm(name))
    const rank=index<0?1:(talents[index].rank??1)+1
    const max=talentMax(c,name)
    if(max!==undefined&&rank>max) throw new Error('Достигнут максимум таланта «'+name+'». Выберите другой талант.')
    if(index<0) talents.push({name,rank,notes:''})
    else talents[index]={...talents[index],rank}
    log.push(name+' +1')
  }
  if(!log.length) return c
  const updated=record({...c,skills,talents},{kind:'bonus',amount:0,source:'start',date:today(),
    title:'Стартовые повышения карьеры',levelId:first?.id??0,comment:log.join(', ')})
  const limits=resourceLimits(updated)
  return recalc({...updated,fortune:limits.fortune,fourth:{...updated.fourth!,resolve:limits.resolve}},true)
}

type Props={sheet:Character;missing:string[];save:(c:Character)=>void;close:()=>void;back:()=>void;cancel:()=>void}
export function StartingCareer({sheet,missing,save,close,back,cancel}:Props){
  const {first,skills,talents}=slots(sheet)
  const content=useContent()
  const [talent,setTalent]=useState('')
  const [points,setPoints]=useState(()=>skills.map(()=>'0'))
  const [pending,setPending]=useState<{result:Character;gaps:string[]}>()
  const total=points.reduce((sum,n)=>sum+Number(n),0)
  const each=40/skills.length
  function submit(data:FormData){
    const gaps=[...missing]
    const result=finishCareer(sheet,data,gaps,content)
    if(gaps.length) setPending({result,gaps})
    else {save(result);close()}
  }
  return <><Form next close={close} cancel={cancel} back={back} label="Создать персонажа" submit={submit}>
    <p className="hint">{first?sheet.career+' · Первая ступень · '+first.name:'Для своей карьеры укажите талант и навыки вручную.'} Начальные повышения бесплатны.</p>
    <section>
      <h3>Талант карьеры · 1 на выбор</h3>
      {first?<label>Талант<select name="jobTalent" value={talent} onChange={e=>setTalent(e.target.value)}>
        <option value="">Не выбрано</option>
        {talents.map(t=>{
          const known=sheet.talents.find(x=>norm(x.name)===norm(t))
          const full=known&&(known.rank??1)>=(talentMax(sheet,t)??Infinity)
          return <option key={t} value={t} disabled={!!full}>{t}{full?' · уже на максимуме':known?' · +1 уровень':''}</option>
        })}
      </select></label>:<Pick id="jobTalent" title="Талант"/>}
      {talent.endsWith(' (на выбор)')&&<input name="jobSpec" key={talent} aria-label="Специализация таланта" placeholder="Специализация" maxLength={70}/>}
    </section>
    <section className="career-start">
      <h3 aria-live="polite">Навыки карьеры · {total} / 40</h3>
      <p className="hint">До 10 шагов на навык. Повышения народа прибавляются сверх этого лимита.</p>
      <div className="split">
        <button type="button" className="quiet" onClick={()=>setPoints(skills.map(()=>String(each)))}>Распределить по {each}</button>
        <button type="button" className="quiet" onClick={()=>setPoints(skills.map(()=>'0'))}>Сбросить</button>
      </div>
      {skills.map((name,i)=>{
        const n=Number(points[i])
        const options=alternatives(name)
        const title=name||'Навык '+(i+1)
        const base=sheet.skills.find(s=>norm(s.name)===norm(name))?.level
        const change=(value:string)=>setPoints(points.map((v,k)=>i===k?value:v))
        return <div key={i} className="career-start-row">
          <div>{first?<>{name}{base&&<small>Народ +{base} · Итог +{base+n}</small>}</>:<Pick id={'jobSkill'+i} title={title} skill/>}
            {name.endsWith(' (на выбор)')&&<input name={'special'+i} aria-label={'Специализация · '+name} placeholder="Специализация" maxLength={70}/>}
            {options&&<select aria-label={'Специализация · '+name} name={'special'+i}>
              <option value="">Выберите вариант</option>{options.map(o=><option key={o}>{o}</option>)}
            </select>}
          </div>
          <button type="button" className="outline" aria-label={title+' −1'} disabled={!n} onClick={()=>change(String(n-1))}>−</button>
          <input type="number" inputMode="numeric" name={'points'+i} aria-label={title+' · шаги'} min={0} max={10}
            value={points[i]} onFocus={e=>e.currentTarget.select()} onChange={e=>change(e.target.value)}/>
          <button type="button" className="outline" aria-label={title+' +1'} disabled={n>=10||total>=40} onClick={()=>change(String(n+1))}>+</button>
        </div>
      })}
      <p className={total>40?'error':'hint'}>{total>40?'Снимите лишние шаги · '+(total-40):'Осталось распределить · '+(40-total)}</p>
    </section>
  </Form>
  {pending&&<Modal title="Создать персонажа с пропусками?" close={()=>setPending(undefined)}>
    <Form close={close} cancel={()=>setPending(undefined)} label="Создать персонажа" submit={()=>save(pending.result)}>
      <ul>{pending.gaps.map((gap,i)=><li key={i}>{gap}</li>)}</ul>
      <p className="hint">Сохранятся выбранные улучшения и вещи. Пропущенные пункты можно добавить позже в листе персонажа.</p>
    </Form>
  </Modal>}</>
}
