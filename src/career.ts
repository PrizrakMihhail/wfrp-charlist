import {careerInfo} from './fourth'
import {choices,purchase,today,type PurchaseOptions} from './experience'
import {allowed,defaults} from './content'
import type {Character} from './model'
import careers from './data/4e/careers.json'
import levels from './data/4e/levels.json'

const byCareer=new Map(careers.map(job=>[job.id,levels.filter(l=>l.career===job.id).sort((a,b)=>a.tier-b.tier)]))

export function progress(c:Character){
  const {career,level}=careerInfo(c.fourth?.levelId??0)
  const target=(level?.tier??1)*5
  const stats=choices(c,'stat').filter(x=>x.career)
  const skills=choices(c,'skill').filter(x=>x.career)
  const talents=choices(c,'talent').filter(x=>x.career)
  const statCount=stats.filter(x=>x.level>=target).length
  const skillCount=skills.filter(x=>x.level>=target).length
  const talentCount=talents.filter(x=>x.level>0).length
  const complete=!!level&&stats.length===statCount&&skillCount>=8&&talentCount>=1
  const ranks=career?byCareer.get(career.id)??[]:[]
  return {career,level,target,stats,skills,talents,statCount,skillCount,talentCount,complete,ranks}
}

export const paths={
  next:'Следующая ступень',back:'Предыдущие ступени',same:'Новая карьера в своём классе',
  lateral:'Другая карьера на той же ступени',cross:'Новый класс и карьера',
  special:'Особый переход по решению ведущего',endeavour:'Затея между приключениями',start:'Выбрать первую карьеру',
}
export type Path=keyof typeof paths
export const pathKeys=Object.keys(paths) as Path[]
type State=ReturnType<typeof progress>
export function destinations(state:State,path:Path,content=defaults){
  const {career,level,complete}=state
  return careers.filter(job=>job.id===career?.id||allowed(job,content)).map(job=>{
    const sameJob=job.id===career?.id
    const sameClass=job.group===career?.group
    const ranks=byCareer.get(job.id)!.filter(l=>{
      if(l.id===level?.id) return false
      if(!level||!career) return path==='start'
      switch(path){
        case 'next':return sameJob&&l.tier===level.tier+1
        case 'back':return sameJob&&l.tier<level.tier
        case 'same':return !sameJob&&sameClass&&l.tier===1
        case 'cross':return !sameClass&&l.tier===1
        case 'lateral':return complete&&level.tier>1&&!sameJob&&sameClass&&l.tier===level.tier
        case 'special':case 'endeavour':return true
        default:return false
      }
    })
    return {job,ranks}
  }).filter(row=>row.ranks.length)
}

export function changePrice(state:State,path:Path,group:string){
  const base=path==='start'?0:path==='endeavour'?(state.complete?0:100):(state.complete?100:200)
  const extra=path!=='endeavour'&&state.career&&state.career.group!==group?100:0
  return {base,extra,total:base+extra}
}

export function changeCareer(c:Character,path:Path,id:number,free:boolean,comment:string,content=defaults,options:PurchaseOptions={}){
  const state=progress(c)
  const option=destinations(state,path,content).find(row=>row.ranks.some(l=>l.id===id))
  if(!c.fourth||!option) throw new Error('Проверьте выбранную карьеру и ступень.')
  const {job,ranks}=option
  const rank=ranks.find(l=>l.id===id)!
  const amount=free?0:changePrice(state,path,job.group).total
  const describe=(career:string,l:typeof rank)=>
    l.tier+'. '+l.name+(l.name===career?'':' ('+career+')')
  const before=state.level?describe(c.career,state.level):c.career||'Без карьеры'
  const after=state.career?.id===job.id?rank.tier+'. '+rank.name:describe(job.name,rank)
  const title=paths[path]+' · '+before+' → '+after
  return purchase({...c,career:job.name,fourth:{...c.fourth,levelId:id}},{
    source:'transition',levelId:c.fourth.levelId,
    title,amount,date:today(),comment,kind:amount?'advance':'bonus',transition:{from:c.fourth.levelId,to:id}
  },options)
}
