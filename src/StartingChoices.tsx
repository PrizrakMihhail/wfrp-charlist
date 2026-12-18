import {useContent,defaults} from './content'
import { StartingGearFields } from './StartingGearFields'
import {CustomAncestry,customAncestry} from './CustomAncestry'
import { collectGear } from './startingGear'
import {record,today} from './experience'
import { useState } from 'react'
import { careerInfo, catalogue4, names4, splitSkills } from './fourth'
import { fourthKeys, recalc, resourceLimits, type Character, type Skill } from './model'
import { Form, Modal, field, num } from './ui'
import peoples from './data/4e/peoples.json'
import random from './data/4e/random-talents.json'
import './starting.css'

export function talentSlots(text:string){
  return splitSkills(text).flatMap(entry=>{
    const count=Number(entry.match(/Случайный талант х(\d+)/)?.[1]??1)
    const options=entry.replace(/ х\d+$/,'').split(/ или (?![^()]*\))/).flatMap(t=>{
      if(t==='Случайный талант') return random
      const choice=t.match(/^(.+) \((.+) или (.+)\)$/)
      return choice?[choice[1]+' ('+choice[2]+')',choice[1]+' ('+choice[3]+')']:[t]
    })
    return Array.from({length:count},()=>({label:entry.replace(/ х\d+$/,''),options}))
  })
}

function availableStats(c:Character){
  const {career}=careerInfo(c.fourth!.levelId)
  return fourthKeys.filter(k=>!career||career.advances[k]===1)
}
const custom=/\((на выбор|любое|любой)\)/
function resolveName(name:string,key:string,data:FormData){
  if(!custom.test(name)) return name
  const spec=field(data,key)
  if(!spec && name.startsWith('Роковое Пророчество')) return 'Роковое Пророчество'
  if(!spec) return ''
  return name.replace(custom,()=> '('+spec+')')
}

function standardAncestry(people:typeof peoples[number],data:FormData,gaps:string[]){
  const talents=talentSlots(people.talents).flatMap(({options},i)=>{
    const choice=options.length===1?options[0]:field(data,'talent'+i)
    if(!choice) { gaps.push('Не выбран талант №'+(i+1)); return [] }
    if(!options.includes(choice)) throw new Error('Выберите все таланты народа.')
    const name=resolveName(choice,'spec'+i,data)
    if(!name) { gaps.push('Нет специализации — '+choice); return [] }
    return [{name,rank:1,notes:''}]
  })
  const skills:Skill[]=[]
  splitSkills(people.skills).forEach((raw,i)=>{
    const level=num(data,'skill'+i)
    if(!level) return
    const base=catalogue4.find(s=>s.name===raw.split(' (')[0])!
    const name=resolveName(raw.replace('боевой арго или воровской арго',field(data,'argot'+i)),'skillSpec'+i,data)
    if(!name) { gaps.push('Нет специализации — '+raw); return }
    skills.push({...base,name,level})
  })
  return {talents,skills}
}

export function finishCreation(c:Character,data:FormData,missing?:string[],content=defaults){
  const gaps:string[]=[]
  const people=c.customRace?undefined:peoples.find(t=>t.name===c.race)
  const {talents,skills}=people?standardAncestry(people,data,gaps):customAncestry(data,gaps,content)
  for(const list of [skills,talents]){
    if(new Set(list.map(t=>t.name.toLowerCase())).size!==list.length)
      throw new Error('Повторяются навыки или таланты. Выберите разные варианты.')
  }
  if(skills.some(s=>![3,5].includes(s.level))) throw new Error('Допустимы только +3 и +5.')
  for(const n of [5,3]){
    const count=skills.filter(s=>s.level===n).length
    if(count>3) throw new Error('Можно выбрать только три навыка на +'+n+'.')
    if(count<3) gaps.push('Выбрано навыков на +'+n+' — '+count+' из 3')
  }
  const stats={...c.stats}
  let total=0
  for(const k of availableStats(c)){
    const advances=num(data,'advance'+k)
    if(!Number.isInteger(advances)||advances<0||advances>5) throw new Error('Недопустимое повышение.')
    stats[k]={base:stats[k]!.base,advances}
    total+=advances
  }
  if(total>5) throw new Error('Доступно только пять шагов характеристик.')
  if(total<5) gaps.push('Распределено шагов характеристик — '+total+' из 5')
  const items=collectGear(c.fourth!.levelId,data,gaps,content)
  if(!missing && gaps.length) throw new Error(gaps.join('. '))
  missing?.push(...gaps)
  const starting=[
    ...availableStats(c).filter(k=>stats[k]!.advances).map(k=>names4[k][1]+' +'+stats[k]!.advances),
    ...skills.map(s=>s.name+' +'+s.level),...talents.map(t=>t.name),
  ]
  const base=starting.length?record(c,{kind:'bonus',date:today(),amount:0,title:'Стартовые повышения',
    source:'start',levelId:c.fourth!.levelId,comment:starting.join(', ')}):c
  const updated={...base,talents,skills,stats,items:[...c.items,...items]}
  const limits=resourceLimits(updated)
  return recalc({...updated,fortune:limits.fortune,fourth:{...c.fourth!,resolve:limits.resolve}},true)
}

function Talent({slot,index}:{slot:ReturnType<typeof talentSlots>[number];index:number}){
  const {options,label}=slot
  const [value,set]=useState(options.length===1?options[0]:'')
  return <div>
    {options.length===1?<b>{value}</b>:<label>{label==='Случайный талант'?label:'Талант на выбор'}
      <select name={'talent'+index} value={value} onChange={e=>set(e.target.value)}>
        <option value="">Выберите талант</option>
        {options.map(t=><option key={t}>{t}</option>)}
      </select>
    </label>}
    {custom.test(value)&&<input key={value} name={'spec'+index} maxLength={70} aria-label={value} placeholder={value.startsWith('Роковое')?'Пророчество (необязательно)':'Специализация'}/>}
  </div>
}

function Advances({c}:{c:Character}){
  const [points,set]=useState<Record<string,number>>({})
  const total=Object.values(points).reduce((a,b)=>a+b,0)
  return <section>
    <h3>Характеристики · {total} / 5</h3>
    <p className="hint">{c.fourth!.levelId?'Первая ступень карьеры «'+c.career+'»':'Без стандартной карьеры выберите характеристики вручную.'}</p>
    {availableStats(c).map(k=>{
      const n=points[k]??0
      const title=names4[k][1]
      return <div key={k} className="start-stat"><span>{title}</span>
        <input type="hidden" name={'advance'+k} value={n}/>
        <button type="button" className="outline" aria-label={title+' −1'} disabled={!n} onClick={()=>set({...points,[k]:n-1})}>−</button>
        <b>+{n}</b>
        <button type="button" className="outline" aria-label={title+' +1'} disabled={total>=5} onClick={()=>set({...points,[k]:n+1})}>+</button>
        <span>{c.stats[k]!.base} → {c.stats[k]!.base+n}</span>
      </div>
    })}
  </section>
}

type Props={c:Character;save:(c:Character)=>void;close:()=>void;cancel:()=>void;back:()=>void}
export function StartingChoices({c,save,close,cancel,back}:Props){
  const people=c.customRace?undefined:peoples.find(p=>p.name===c.race)
  const [levels,set]=useState<Record<number,number>>({})
  const count=(n:number)=>Object.values(levels).filter(v=>v===n).length
  const [pending,setPending]=useState<{sheet:Character;missing:string[]}>()
  const content=useContent()
  function submit(data:FormData){
    const missing:string[]=[]
    const sheet=finishCreation(c,data,missing,content)
    if(missing.length) setPending({sheet,missing})
    else {save(sheet);close()}
  }
  return <><Form next close={close} back={back} cancel={cancel} label="Создать персонажа" submit={submit}>
    <p className="hint">{c.name} · {c.race} · Начальные улучшения не расходуют опыт.</p>
    {!people?<CustomAncestry/>:<><section><h3>Таланты народа</h3>
      <div className="start-grid">{talentSlots(people.talents).map((slot,i)=><Talent key={i} slot={slot} index={i}/>)}</div>
    </section>
    <section><h3>Навыки народа</h3>
      <p className="hint" aria-live="polite">По +5 — {count(5)} из 3 · По +3 — {count(3)} из 3</p>
      <div className="start-grid">{splitSkills(people.skills).map((name,i)=><div key={i}>
        <label className="start-skill">{name}<select name={'skill'+i} value={levels[i]??0} onChange={e=>set({...levels,[i]:+e.target.value})}>
          <option value="0">—</option>
          {[5,3].map(n=><option key={n} value={n} disabled={levels[i]!==n&&count(n)>=3}>+{n}</option>)}
        </select></label>
        {!!levels[i]&&custom.test(name)&&<input maxLength={70} aria-label={'Специализация · '+name} name={'skillSpec'+i} placeholder="Специализация"/>}
        {!!levels[i]&&name.includes('боевой арго или')&&<select aria-label="Арго" name={'argot'+i}><option>боевой арго</option><option>воровской арго</option></select>}
      </div>)}</div>
    </section>
    </>}
    <Advances c={c} key={careerInfo(c.fourth!.levelId).career?.id??0}/>
    <StartingGearFields levelId={c.fourth!.levelId}/>
  </Form>
  {pending && <Modal title="Создать персонажа с пропусками?" close={()=>setPending(undefined)}>
    <Form close={close} cancel={()=>setPending(undefined)} label="Создать персонажа" submit={()=>save(pending.sheet)}>
      <ul>{pending.missing.map((gap,i)=><li key={i}>{gap}</li>)}</ul>
      <p className="hint">Сохранятся выбранные улучшения и вещи. Пропущенные пункты можно добавить позже в листе персонажа.</p>
    </Form>
  </Modal>}</>
}
