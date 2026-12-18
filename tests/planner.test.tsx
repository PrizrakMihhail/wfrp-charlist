import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {advance,choices,sourceText,talentMax} from '../src/experience'
import {changeCareer,progress} from '../src/career'
import {applyPlan,previewPlan,compareTransition,planSchema,type PlanStep} from '../src/planner'
import {PlannerPage} from '../src/PlannerPage'
import {exportJSON,importJSON} from '../src/model'
import {exampleFourth} from './fixtures'

const skill:PlanStep={kind:'skill',name:'Атлетика',target:'Атлетика',mode:'career',steps:1,comment:''}
const transition:PlanStep={kind:'transition',id:227,path:'next',free:false,comment:'Новая ступень'}

it('считает уровни магии Хаоса по 100 опыта и ограничивает их числом заклинаний выбранной школы',()=>{
  const c=exampleFourth()
  const name='Магия Хаоса (Школа)'
  const target='Магия Хаоса (Нургл)'
  const step:PlanStep={kind:'talent',name,target,steps:2,mode:'training',comment:''}
  const item=choices(c,'talent').find(t=>t.name===name)!
  expect(talentMax(c,'Магия Хаоса (Тзинч)')).toBe(1)
  expect(talentMax(c,'Магия Хаоса (Школа Слаанеша)')).toBe(3)
  expect(talentMax(c,target)).toBe(2)
  expect(talentMax(c,name)).toBeUndefined()
  expect(previewPlan(c,[step]).rows[0]).toMatchObject({details:'2 × 100',entry:{amount:200}})
  const updated=advance(c,'talent',item,2,'training','',target)
  expect(applyPlan(c,[step])).toEqual(updated)
  expect(previewPlan(c,[{...step,steps:3}]).error).toMatch(/максимум/)
  const taken=choices(updated,'talent').find(t=>t.name===target)!
  expect(()=>advance(updated,'talent',taken,1,'training','')).toThrow(/максимум/)
  expect(()=>advance(updated,'talent',item,1,'training','','Магия Хаоса (Школа Нургла)')).toThrow(/существующую/)
  expect(advance(updated,'talent',taken,1,'bonus','Дар').spentXP).toBe(updated.spentXP)
})

it('план не меняет лист и пересчитывает цену при переходе через пять повышений',()=>{
  const c=exampleFourth()
  c.skills.find(s=>s.name==='Атлетика')!.level=4
  const original=exportJSON(c)
  const steps=[skill,skill,transition]
  const preview=previewPlan(c,steps)
  expect(preview.rows.map(x=>x.entry.amount)).toEqual([10,15,200])
  expect(preview.rows.map(x=>x.balance)).toEqual([340,325,125])
  const next=applyPlan(c,planSchema.parse(JSON.parse(JSON.stringify(steps))))
  const buy=(sheet:typeof c)=>advance(sheet,'skill',choices(sheet,'skill').find(s=>s.name==='Атлетика')!,1,'career','')
  expect(next).toEqual(changeCareer(buy(buy(c)),'next',227,false,transition.comment))
  expect(preview.projected).toEqual(next)
  expect(previewPlan(c,[{...skill,steps:2}]).rows[0].details).toBe('10 + 15')
  expect(exportJSON(c)).toBe(original)
})

it('можно планировать в дефицит, но нельзя списать часть покупок',()=>{
  const c=exampleFourth()
  c.xp=c.spentXP+15
  const steps=[skill,transition]
  const preview=previewPlan(c,steps)
  expect(preview.left).toBe(-200)
  expect(preview.projected.fourth!.levelId).toBe(227)
  expect(()=>applyPlan(c,steps)).toThrow(/Не хватает/)
  expect(c.xpLog).toBeUndefined()
  expect(c.fourth!.levelId).toBe(226)
  expect(c.skills.find(s=>s.name==='Атлетика')!.level).toBe(5)
})

it('пересчитывает готовность и стоимость перехода после последнего шага',()=>{
  const c=exampleFourth()
  const state=progress(c)
  for(const item of state.stats)c.stats[item.key!]!.advances=state.target
  c.skills=state.skills.slice(0,8).map(x=>({...x.skill!,level:state.target}))
  c.skills[0].level--
  const name=c.skills[0].name
  const next={...skill,name,target:name}
  expect(compareTransition(c,progress(c),'next',state.career!.group)).toMatchObject({now:200,total:15,after:100,combined:115})
  const plan=previewPlan(c,[next,transition])
  expect(plan.rows[0].complete).toBe(true)
  expect(plan.total).toBe(115)
  expect(applyPlan(c,[next,transition]).spentXP).toBe(c.spentXP+115)
  expect(previewPlan(c,[transition]).total).toBe(200)
})

it('привязывает цену и источник к ступени покупки и проверяет обоснование',()=>{
  const c=exampleFourth()
  const step={...skill,customCost:3,comment:'Согласовано с ведущим'}
  const gifted={...skill,mode:'bonus' as const}
  const result=importJSON(exportJSON(applyPlan(c,[transition,step,gifted])))
  expect(result.xpLog!.at(-2)).toMatchObject({standardCost:15,amount:3,source:'career',levelId:227,comment:step.comment})
  expect(result.xpLog!.at(-1)).toMatchObject({source:'bonus',amount:0,levelId:227})
  expect(()=>applyPlan(c,[{...step,comment:' '}])).toThrow(/комментарии/)
  expect(()=>applyPlan(c,[{...step,customCost:-1}])).toThrow()
  expect(sourceText({...result.xpLog!.at(-1)!,source:undefined,levelId:undefined})).toContain('Источник не указан')
})

it('после удаления необходимого перехода блокирует зависимые шаги',()=>{
  const c=exampleFourth()
  const later={...transition,id:228}
  expect(previewPlan(c,[transition,later]).error).toBe('')
  const invalid=previewPlan(c,[later,skill])
  expect(invalid.error).toContain('ступень')
  expect(invalid.rows).toHaveLength(0)
  expect(()=>applyPlan(c,[later,skill])).toThrow()
})

it('показывает планировщик и предварительный карьерный путь',()=>{
  const html=renderToStaticMarkup(<PlannerPage c={exampleFourth()} owner="" close={()=>{}} done={()=>{}} save={()=>{throw Error()}}/>)
  expect(html).toContain('Планировщик прокачки')
  expect(html).toContain('Карьера по плану')
  expect(html).toContain('Недостающие повышения')
})
