import {it,expect} from 'vitest'
import {exampleFourth} from './fixtures'
import {finishCareer} from '../src/StartingCareer'
import {splitSkills} from '../src/fourth'
import {exportJSON,importJSON} from '../src/model'
import levels from '../src/data/4e/levels.json'

function character(id:number){
  const c=exampleFourth()
  c.fourth!.levelId=id
  c.skills=[]
  c.talents=[]
  return c
}

it('позволяет распределить 40 шагов на каждой стартовой ступени',()=>{
  for(const first of levels.filter(l=>l.tier===1)){
    const c=character(first.id)
    const data=new FormData()
    const skills=splitSkills(first.skills)
    skills.forEach((s,i)=>{
      data.set('points'+i,String(40/skills.length))
      if(s.includes('на выбор')) data.set('special'+i,'Пример')
      if(s.includes(' или ')) data.set('special'+i,s.split(' (')[1].split(/, | или /)[0])
    })
    data.set('jobTalent',splitSkills(first.talents)[0])
    data.set('jobSpec','Пример')
    const gaps:string[]=[]
    const result=finishCareer(c,data,gaps)
    expect(gaps,first.name).toEqual([])
    expect(result.skills.reduce((n,s)=>n+s.level,0)).toBe(40)
    expect(result.talents).toHaveLength(1)
    expect(result.spentXP).toBe(c.spentXP)
    expect(result.xpLog!.at(-1)).toMatchObject({amount:0,source:'start',levelId:first.id})
  }
})

it('складывает расовые и карьерные шаги и повышает повторяемый талант',()=>{
  const c=character(126)
  c.skills=[{name:'Выживание',level:5,basic:true,stat:'int'}]
  c.talents=[{name:'Здоровяк',notes:'',rank:1}]
  const data=new FormData()
  data.set('points0','10')
  data.set('jobTalent','Здоровяк')
  const gaps:string[]=[]
  const next=importJSON(exportJSON(finishCareer(c,data,gaps)))
  expect(next.skills).toEqual([{...c.skills[0],level:15}])
  expect(next.talents).toEqual([{...c.talents[0],rank:2}])
  expect(c.skills[0].level).toBe(5)
  expect(c.talents[0].rank).toBe(1)
  expect(gaps).toHaveLength(1)
})

it('проверяет лимиты и допускает пропуски',()=>{
  const c=character(225)
  const data=new FormData()
  const gaps:string[]=[]
  expect(finishCareer(c,data,gaps)).toBe(c)
  expect(gaps).toHaveLength(2)
  data.set('jobTalent','Меткость')
  expect(()=>finishCareer(c,data,[])).toThrow(/первой ступени/)
  data.set('points0','11')
  expect(()=>finishCareer(c,data,[])).toThrow(/10 шагов/)
  for(let i=0;i<5;i++) data.set('points'+i,'10')
  expect(()=>finishCareer(c,data,[])).toThrow(/40 шагов/)
})

it('поддерживает собственную карьеру',()=>{
  const data=new FormData()
  data.set('jobSkill0','Атлетика')
  data.set('points0','7')
  data.set('jobTalent','Фортуна')
  const c=finishCareer(character(0),data,[])
  expect(c.skills[0]).toMatchObject({name:'Атлетика',level:7})
  expect(c.talents[0].name).toBe('Фортуна')
  expect(c.fortune).toBe(c.fate+1)
})
