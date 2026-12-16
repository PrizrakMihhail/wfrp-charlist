import {it,expect} from 'vitest'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {Experience} from '../src/Development'
import {progress,changeCareer,changePrice,destinations} from '../src/career'
import { careerSkills } from '../src/fourth'
import { exampleFourth } from './fixtures'
import {exportJSON,importJSON} from '../src/model'
import {journal} from '../src/experience'
import levels from '../src/data/4e/levels.json'

function finished(){
  const c=exampleFourth()
  const state=progress(c)
  for(const x of state.stats)c.stats[x.key!]!.advances=state.target
  c.skills=state.skills.slice(0,8).map(x=>({...x.skill!,level:state.target}))
  return c
}

it('показывает подсказку только в обзоре завершённой промежуточной ступени',()=>{
  const html=(c:ReturnType<typeof finished>,overview=true)=>renderToStaticMarkup(
    createElement(Experience,{c,save:()=>{},open:overview?()=>{}:undefined}))
  const c=finished()
  expect(html(exampleFourth())).not.toContain('role="tooltip"')
  expect(html(c)).toContain('Можно перейти на 3-ю ступень')
  expect(html({...c,xp:c.spentXP})).toContain('не хватает 100 опыта')
  expect(html(c,false)).not.toContain('role="tooltip"')
  expect(html(changeCareer(c,'next',227,false,''))).not.toContain('role="tooltip"')
  const last=changeCareer(c,'special',228,true,'')
  const state=progress(last)
  for(const x of state.stats) last.stats[x.key!]!.advances=20
  for(const s of last.skills) s.level=20
  last.talents.push({name:state.talents[0].name,rank:1,notes:''})
  expect(progress(last).complete).toBe(true)
  expect(html(last)).not.toContain('role="tooltip"')
})

it('требует все характеристики, восемь навыков и талант именно текущей ступени',()=>{
  const c=finished()
  expect(progress(c)).toMatchObject({complete:true,target:10,skillCount:8})
  c.skills[0].level--
  expect(progress(c).complete).toBe(false)
  c.skills[0].level++
  c.stats.ws.advances--
  expect(progress(c).complete).toBe(false)
  c.stats.ws.advances++
  c.talents=c.talents.filter(t=>t.name==='Тень')
  expect(progress(c).complete).toBe(false)
})

it('фиксирует переход и расходы в JSON, сохраняя умения',()=>{
  const c=finished()
  const next=importJSON(exportJSON(changeCareer(c,'next',227,false,'Повышение')))
  expect(next.fourth?.levelId).toBe(227)
  expect(next.spentXP-c.spentXP).toBe(100)
  expect(next.skills).toEqual(c.skills)
  expect(journal(next).at(-1)).toMatchObject({transition:{from:226,to:227},comment:'Повышение'})
  expect(progress(next).target).toBe(15)
  expect(changeCareer(next,'back',225,false,'').spentXP-next.spentXP).toBe(200)
  expect(()=>changeCareer(c,'next',228,false,'')).toThrow()
  expect(changeCareer(c,'special',228,true,'').spentXP).toBe(c.spentXP)
})

it('различает смену класса, равную ступень и затею',()=>{
  for(const c of [exampleFourth(),finished()]){
    const state=progress(c)
    const cross=destinations(state,'cross')[0]
    const base=state.complete?100:200
    expect(changePrice(state,'cross',cross.job.group).total).toBe(base+100)
    expect(changePrice(state,'same',state.career!.group).total).toBe(base)
    expect(destinations(state,'lateral').length>0).toBe(state.complete)
    const next=changeCareer(c,'endeavour',cross.ranks[0].id,false,'')
    expect(next.career).toBe(cross.job.name)
    expect(next.spentXP-c.spentXP).toBe(base-100)
    expect(()=>changeCareer({...c,xp:c.spentXP},'cross',cross.ranks[0].id,false,'')).toThrow()
  }
})

it('помнит альтернативную ветку после перехода на следующую ступень',()=>{
  const c=exampleFourth()
  const rank=levels.find(l=>l.name==='Диакон Ранальда')!
  const first=changeCareer(c,'special',rank.id,true,'')
  const second=changeCareer(first,'next',levels.find(l=>l.career===rank.career&&l.tier===2)!.id,true,'')
  const skills=careerSkills(second)
  expect(skills).toEqual(expect.arrayContaining(careerSkills(first)))
  expect(skills.length).toBe(careerSkills(first).length+6)
})

it('учитывает конкретную специализацию из нескольких вариантов',()=>{
  const c=changeCareer(exampleFourth(),'special',560,true,'')
  c.skills.push({name:'Ремесло (кузнец)',level:5,basic:false,stat:'dex'})
  expect(progress(c).skills).toContainEqual(expect.objectContaining({name:'Ремесло (кузнец)',level:5}))
})
