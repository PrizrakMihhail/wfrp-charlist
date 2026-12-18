import {z} from 'zod'
import {changeCareer,changePrice,pathKeys,progress,type Path} from './career'
import {advance,canSpecialize,choices,price,type Entry,type Kind,type Mode} from './experience'
import {defaults} from './content'
import {careerInfo,careerSkills} from './fourth'
import {charSchema,type Character} from './model'

const common={
  comment:z.string().max(20000),
  customCost:z.int().min(0).max(999999).optional(),
}
export const planSchema=z.array(z.discriminatedUnion('kind',[
  z.object({...common,kind:z.literal('transition'),path:z.enum(pathKeys),id:z.int().min(1).max(999),free:z.boolean()}),
  z.object({...common,kind:z.enum(['stat','skill','talent']),name:z.string().min(1).max(120),
    target:z.string().min(1).max(120),steps:z.int().min(1).max(999),mode:z.enum(['career','outside','training','bonus'])}),
]))
export type PlanStep=z.infer<typeof planSchema>[number]
export type PurchaseTarget={save:(c:Character)=>void;plan?:never}|{save?:never;plan:(step:PlanStep)=>void}

export function costDetails(kind:Kind,start:number,steps:number,mode:Mode,name=''){
  if(mode==='bonus') return 'Бесплатно'
  const groups:{cost:number;count:number}[]=[]
  for(let i=0;i<steps;i++){
    const cost=price(kind,start+i,1,mode==='outside'?'career':mode,name)
    const last=groups.at(-1)
    if(last?.cost===cost) last.count++
    else groups.push({cost,count:1})
  }
  const parts=groups.map(g=>g.count>1?g.count+' × '+g.cost:g.cost).join(' + ')
  return mode==='outside'?'('+parts+') × 2':parts
}

function execute(c:Character,step:PlanStep,content:typeof defaults,preview:boolean){
  const options={preview,customCost:step.customCost}
  if(step.kind==='transition'){
    const state=progress(c)
    const next=changeCareer(c,step.path,step.id,step.free,step.comment,content,options)
    const {base,extra}=changePrice(state,step.path,careerInfo(step.id).career!.group)
    const details=step.free?'Бесплатно':base+(extra?' + '+extra+' за смену класса':' за переход')
    return {next,details}
  }
  const {kind,name,mode,target,steps,comment}=step
  const item=choices(c,kind).find(x=>x.name===name)
  if(!item||mode==='training'&&item.career) throw new Error('Повышение недоступно на этой ступени.')
  if(target!==name&&(!canSpecialize(kind,item)||!target.startsWith(name.split(' (')[0]+' (')||!target.endsWith(')')))
    throw new Error('Выберите специализацию заново.')
  const next=advance(c,kind,item,steps,mode,comment,target,options)
  return {next,details:costDetails(kind,item.level,steps,mode,target)}
}

type Result={entry:Entry;details:string;balance:number;complete:boolean;readiness:string}
export function previewPlan(c:Character,steps:PlanStep[],content=defaults){
  const rows:Result[]=[]
  let projected=c
  let error=''
  for(const step of steps){
    try {
      const {next,details}=execute(projected,step,content,true)
      const state=progress(next)
      const readiness=state.level?[
        'Характеристики '+state.statCount+'/'+state.stats.length,
        'навыки '+Math.min(8,state.skillCount)+'/8',
        'таланты '+Math.min(1,state.talentCount)+'/1',
      ].join(' · '):''
      rows.push({entry:next.xpLog!.at(-1)!,details,balance:next.xp-next.spentXP,complete:state.complete,readiness})
      projected=next
    }catch(e){
      error=e instanceof Error?e.message:'Проверьте шаг плана.'
      break
    }
  }
  return {projected,rows,error,total:projected.spentXP-c.spentXP,left:c.xp-projected.spentXP}
}

export function applyPlan(c:Character,steps:PlanStep[],content=defaults){
  if(!steps.length) throw new Error('План пуст.')
  const result=planSchema.parse(steps).reduce((sheet,step)=>execute(sheet,step,content,false).next,c)
  const checked=charSchema.safeParse(result)
  if(!checked.success) throw new Error('План превышает ограничения листа. Проверьте значения и размер записей.')
  return checked.data
}

// Estimate the least expensive standard purchases. Alternatives in one career
// skill slot cannot be selected twice to satisfy the eight-skill requirement.
export function completionEstimate(c:Character,state=progress(c)){
  if(!state.level) return
  const {stats,skills,talents,target,skillCount,talentCount}=state
  const needed=(kind:Kind,goal:number)=>(item:typeof skills[number])=>{
    const steps=Math.max(0,goal-item.level)
    return {name:item.name,steps,cost:price(kind,item.level,steps,'career',item.name)}
  }
  const missing=stats.map(needed('stat',target)).filter(x=>x.steps)
  const slots=new Map<string,string>()
  for(const slot of careerSkills(c)){
    const match=slot.match(/^(.+) \((.+ или .+)\)$/)
    if(match) for(const option of match[2].split(/, | или /)) slots.set(match[1]+' ('+option+')',slot)
  }
  const seen=new Set<string>()
  const count=Math.max(0,8-skillCount)
  const candidates=skills.map(needed('skill',target)).filter(x=>x.steps).sort((a,b)=>a.cost-b.cost)
  for(const item of candidates){
    if(seen.size===count) break
    const slot=slots.get(item.name)??item.name
    if(!seen.has(slot)){seen.add(slot);missing.push(item)}
  }
  if(seen.size<count) return
  if(!talentCount){
    const talent=talents.find(x=>x.max===undefined||x.max>=1)
    if(!talent) return
    missing.push(needed('talent',1)(talent))
  }
  return {missing,total:missing.reduce((cost,x)=>cost+x.cost,0)}
}

export function compareTransition(c:Character,state:ReturnType<typeof progress>,path:Path,group:string){
  const estimate=completionEstimate(c,state)
  if(!estimate) return
  const now=changePrice(state,path,group).total
  const after=changePrice({...state,complete:true},path,group).total
  return {...estimate,now,after,combined:after+estimate.total}
}
