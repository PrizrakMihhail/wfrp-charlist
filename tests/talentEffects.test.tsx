import {expect,it} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {exampleFourth} from './fixtures'
import {active,checkBonuses,flipSource,initialValue} from '../src/talentEffects'
import {current,loadStatus,toggleTalent,exportJSON,importJSON,recalc,resourceLimits,flippedSuccess,testResult4,skillTarget} from '../src/model'
import {TalentList} from '../src/TalentList'
import {advance,choices} from '../src/experience'
import {damageText} from '../src/gear'
import {Roller} from '../src/ui'
import skills from '../src/data/4e/skills.json'
import talents from '../src/data/4e/talents.json'
import rules from '../src/data/4e/talent-rules.json'

function hero(...names:string[]){
  const c=exampleFourth()
  c.fourth!.autoTalents=true
  c.talents=names.map(name=>({name,notes:'',rank:1,active:true}))
  return recalc(c)
}

it('сохраняет старые пассивные эффекты и не дублирует их при включении',()=>{
  const c=exampleFourth()
  const render=()=>renderToStaticMarkup(<TalentList c={c} save={()=>{}} edit={()=>{}}/>)
  const limit=loadStatus(c).limit
  expect(render()).not.toContain('talent-switch')
  expect(toggleTalent(c,1)).toBe(c)
  c.fourth!.autoTalents=true
  expect(render()).toContain('Активировать · Меткость')
  expect(active(c,c.talents[2])).toBe(true)
  expect(loadStatus(c).limit).toBe(limit)
  const next=toggleTalent(c,2)
  expect(loadStatus(next).limit).toBe(limit-1)
  expect(loadStatus(toggleTalent(next,2)).limit).toBe(limit)
  c.talents[1].trait=true
  expect(render()).not.toContain('Активировать · Меткость')
})

it('учитывает бонусы без изменения исходных значений и шагов, в том числе после импорта',()=>{
  const c=hero('Закалка','Молниеносная реакция','Быстрые ноги','Бегун','Здоровяк')
  const old=importJSON(exportJSON(c))
  expect(old.fourth!.autoTalents).toBe(true)
  expect(initialValue(old,'t')).toBe(old.stats.t.base+5)
  expect(current(old,'ag')).toBe(47)
  expect(loadStatus(old)).toMatchObject({speed:5,run:24})
  expect(skillTarget(old,{name:'Атлетика',stat:'ag',level:5,basic:true})).toBe(52)
  old.wounds=old.maxWounds-2
  const next=toggleTalent(old,4)
  expect(next.maxWounds).toBe(old.maxWounds-Math.floor(current(old,'t')/10))
  expect(next.maxWounds-next.wounds).toBe(2)
  expect(toggleTalent(next,4).wounds).toBe(old.wounds)
  expect(toggleTalent(old,0).stats).toEqual(old.stats)
  expect(old.spentXP).toBe(c.spentXP)
  old.fourth!.autoTalents=false
  expect(current(old,'ag')).toBe(42)
  expect(loadStatus(old)).toMatchObject({speed:4,run:16})
})

it('сохраняет выбор при покупке ранга и соблюдает предел ресурса',()=>{
  const c=hero('Фортуна')
  c.fortune=c.fate+1
  const next=toggleTalent(c,0)
  expect(next.fortune).toBe(c.fate)
  const choice=choices(next,'talent').find(t=>t.name==='Фортуна')!
  const updated=advance(next,'talent',choice,1,'bonus','')
  expect(resourceLimits(updated).fortune).toBe(c.fate)
  expect(resourceLimits(toggleTalent(updated,0)).fortune).toBe(c.fate+2)
})

it('бонус к УУ не превращает провал в успех, условные эффекты требуют согласия',()=>{
  const c=hero('Бегун','Сильная спина','Коммерсант')
  c.talents[2].rank=2
  expect(checkBonuses(c,'Атлетика')[0].automatic).toBe(false)
  expect(checkBonuses(c,'Плавание')[0].automatic).toBe(true)
  expect(checkBonuses(c,'Подкуп')).toEqual([])
  expect(renderToStaticMarkup(<Roller c={c} check={{name:'Торговля',target:50}} close={()=>{}} fourth/>)).toContain('+2 УУ при успехе')
  expect(testResult4(55,23,2)).toEqual({pass:true,levels:5})
  expect(testResult4(55,64,2)).toEqual({pass:false,levels:-1})
  expect(testResult4(120,98,2)).toEqual({pass:false,levels:-1})
})

it('сопоставляет все записи со строкой проверок хотя бы одной проверке',()=>{
  const listed=talents.filter(t=>(rules as Record<number,{checks:string}>)[t.id].checks)
  const c=hero(...listed.map(t=>t.name))
  const names=[...skills.map(s=>s.name),'Сила','Инициатива','Сила воли','Интеллект','Проворство',
    'Скрытность (города)','Скрытность (дикая природа)','Скрытность (подземелья)','Ремесло (аптекарь)',
    'Артистизм (пение)','Рукопашный бой (кулачное)']
  const matches=new Set(names.flatMap(name=>checkBonuses(c,name).map(b=>b.name)))
  expect(listed.filter(t=>!matches.has(t.name))).toEqual([])
})
it('предлагает переворот только при успехе и подходящей специализации',()=>{
  const c=hero('Бродячий кот')
  expect(flipSource(c,'Скрытность (города)')).toBe('Бродячий кот')
  expect(flipSource(c,'Скрытность (подземелья)')).toBeUndefined()
  expect(flippedSuccess(40,81)).toBe(18)
  expect(flippedSuccess(40,10)).toBeUndefined()
  expect(flippedSuccess(40,100)).toBeUndefined()
})
it('учитывает ранг профильного таланта в формуле листа',()=>{
  const c=hero('Могучий удар','Точный выстрел')
  c.talents[0].rank=2
  const item={quantity:1,weight:0,notes:'',name:'Тест'}
  expect(damageText(c,{...item,damage:'РС+3',category:'melee'})).toBe('РС+3 + 2 (8)')
  expect(damageText(c,{...item,damage:'+4',category:'ranged'})).toBe('+4 + 1')
})
