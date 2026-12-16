import { expect,it } from 'vitest'
import { exampleFourth } from '../src/fourth'
import { charSchema,exportJSON,importJSON } from '../src/model'
import { goalText, resolveGoal, saveGoal } from '../src/ambitions'
import { journal } from '../src/experience'

for(const key of ['shortGoal','longGoal','teamShort','teamLong'] as const){
  it('начисляет опыт один раз и освобождает цель '+key,()=>{
    const c=exampleFourth()
    const active=saveGoal(c,key,'Найти рукопись')
    const done=charSchema.parse(resolveGoal(active,key,'complete'))
    const reward=key==='shortGoal'||key==='teamShort'?50:500
    expect(done.xp).toBe(c.xp+reward)
    expect(done.spentXP).toBe(c.spentXP)
    expect(journal(done)).toHaveLength(journal(c).length+1)
    expect(journal(done).at(-1)).toMatchObject({kind:'income',amount:reward,comment:'Найти рукопись'})
    expect(goalText(done,key)).toBe('')
    expect(()=>resolveGoal(done,key,'complete')).toThrow()
    expect(goalText(active,key)).toBe('Найти рукопись')
  })
}
it('сохраняет другие цели при отказе и не создаёт начисление',()=>{
  const c=exampleFourth()
  delete c.personal
  const first=saveGoal(c,'teamShort','Вернуться')
  const active=importJSON(exportJSON(saveGoal(first,'teamLong','Основать город')))
  const next=resolveGoal(active,'teamLong','abandon')
  expect(next.personal?.teamShort).toBe('Вернуться')
  expect(next.personal?.teamLong).toBe('')
  expect(next.xpLog).toEqual(active.xpLog)
  expect(next.xp).toBe(active.xp)
  expect(()=>saveGoal(c,'shortGoal','  ')).toThrow()
})
