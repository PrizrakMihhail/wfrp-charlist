import { expect,it } from 'vitest'
import { finishCreation,talentSlots } from '../src/StartingChoices'
import { charSchema,createFourth,fourthKeys } from '../src/model'
import { splitSkills,careerInfo } from '../src/fourth'
import peoples from '../src/data/4e/peoples.json'
import levels from '../src/data/4e/levels.json'
import random from '../src/data/4e/random-talents.json'

function answers(p:typeof peoples[number]){
  const data=new FormData()
  const slots=talentSlots(p.talents)
  const used=new Set(slots.filter(s=>s.options.length===1).map(s=>s.options[0]))
  slots.forEach(({options},i)=>{
    const choice=options.find(t=>!used.has(t))??options[0]
    used.add(choice)
    data.set('talent'+i,choice)
    data.set('spec'+i,'Вариант '+i)
  })
  splitSkills(p.skills).slice(0,6).forEach((_,i)=>{
    data.set('skill'+i,i<3?'5':'3')
    data.set('skillSpec'+i,'Вариант '+i)
  })
  data.set('advancews','5')
  return data
}

it('создаёт валидный лист каждого народа с бесплатными начальными шагами',()=>{
  for(const p of peoples){
    const c=createFourth('Тест',p.name)
    const result=charSchema.parse(finishCreation(c,answers(p)))
    expect(result.skills.map(s=>s.level)).toEqual([5,5,5,3,3,3])
    expect(result.talents.some(t=>t.name.includes('Случайный талант'))).toBe(false)
    expect(result.stats.ws.advances).toBe(5)
    expect(result.spentXP).toBe(0)
    expect(result.xpLog?.at(-1)).toMatchObject({source:'start',amount:0,kind:'bonus'})
    expect(result.wounds).toBe(result.maxWounds)
    expect(c.stats.ws.advances).toBe(0)
  }
})
it('ограничивает случайные таланты таблицей книги правил и проверяет распределение',()=>{
  const p=peoples[0], c=createFourth('Тест',p.name)
  expect(random).toHaveLength(32)
  expect(talentSlots(p.talents).filter(t=>t.options.length===32)).toHaveLength(3)
  const data=answers(p)
  data.set('talent1','Вне таблицы')
  expect(()=>finishCreation(c,data)).toThrow(/таланты/)
  const incomplete=answers(p)
  incomplete.delete('skill0')
  expect(()=>finishCreation(c,incomplete)).toThrow(/навыков/)
})
it('позволяет подтвердить пустое и частичное распределение',()=>{
  const c=createFourth('Тест',peoples[0].name)
  const data=new FormData()
  const gaps:string[]=[]
  const empty=finishCreation(c,data,gaps)
  expect(gaps.length).toBeGreaterThan(0)
  expect(empty.skills).toEqual([])
  expect(empty.talents.map(t=>t.name)).toEqual(['Роковое Пророчество'])
  data.set('advancews','2')
  data.set('skill0','5')
  data.set('talent1','Фортуна')
  const result=charSchema.parse(finishCreation(c,data,[]))
  expect(result.stats.ws.advances).toBe(2)
  expect(result.skills[0].level).toBe(5)
  expect(result.talents[1].name).toBe('Фортуна')
  data.set('talent2','Фортуна')
  expect(()=>finishCreation(c,data,[])).toThrow(/Повторяются/)
})

it('добавляет выбранное стартовое имущество при создании с пропусками',()=>{
  const c=createFourth('Тест',peoples[0].name)
  c.fourth!.levelId=61
  const data=new FormData()
  data.set('career61-0','Маска')
  const result=finishCreation(c,data,[])
  expect(result.items.map(t=>t.name)).toContain('Маска')
  expect(result.items.map(t=>t.name)).toContain('Кошель')
  expect(result.items.find(t=>t.name==='Кожаная куртка')?.category).toBe('armour')
  expect(c.items).toHaveLength(0)
})

it('доступны только характеристики первой ступени независимо от выбранной ступени',()=>{
  const p=peoples[0], c=createFourth('Тест',p.name)
  const level=levels.find(l=>l.tier===2)!
  c.fourth!.levelId=level.id
  const {career}=careerInfo(level.id)
  const allowed=fourthKeys.filter(k=>career!.advances[k]===1)
  const data=answers(p)
  data.delete('advancews')
  data.set('advance'+fourthKeys.find(k=>!allowed.includes(k)),'5')
  expect(()=>finishCreation(c,data)).toThrow(/шагов характеристик/)
  data.set('advance'+allowed[0],'2')
  data.set('advance'+allowed[1],'3')
  expect(finishCreation(c,data).stats[allowed[1]]!.advances).toBe(3)
})
