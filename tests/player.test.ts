import { expect,it } from 'vitest'
import { exampleFourth } from './fixtures'
import { charSchema, exportJSON, importJSON, current } from '../src/model'
import { catalogueType, fromBook, gear, protection, weaponTarget, damageText, weapon } from '../src/gear'
import { sheetSkills } from '../src/Player'
import { findQuality,qualityText } from '../src/Qualities'
import reference from '../src/data/4e/reference.json'
import items from '../src/data/4e/items.json'

it('хранит локальные описания всех свойств и распознаёт значения из каталога',()=>{
  const qualities=reference.filter(q=>q.source==='quality')
  expect(qualities).toHaveLength(52)
  for(const q of qualities) expect(qualityText[q.id]?.length).toBeGreaterThan(30)
  for(const item of items) for(const name of item.qualities?.split(/, | или /)??[])
    if(name.trim()) expect(findQuality(name.trim()),name).toBeDefined()
})

it('разделяет предметы по назначению независимо от названия группы',()=>{
  const results=(type:string)=>items.filter(t=>catalogueType(t)===type)
  expect(results('Оружие ближнего боя')).toHaveLength(107)
  expect(results('Оружие дальнего боя')).toHaveLength(68)
  expect(results('Боеприпасы')).toHaveLength(28)
  expect(results('Броня')).toHaveLength(56)
  expect(results('Контейнеры').map(t=>t.name)).toContain('Рюкзак')
  expect(results('Животные и транспорт').map(t=>t.name)).toContain('Баржа')
})

it('переносит числовые показатели и зоны из справочника',()=>{
  const all=items.map(fromBook)
  const armour=all.filter(i=>i.category==='armour')
  expect(armour).toHaveLength(56)
  expect(armour.every(i=>i.zones?.length && Number.isInteger(i.ap))).toBe(true)
  expect(all.filter(weapon)).toHaveLength(175)
  for(const group of [all.slice(0,400),all.slice(400)])
    expect(charSchema.parse({...exampleFourth(),items:group}).items).toEqual(group)
})

it('учитывает только надетую броню, сохраняя ручную поправку',()=>{
  const c=exampleFourth()
  const bonus=Math.floor(current(c,'t')/10)
  c.armour.body=1
  const item=fromBook(items.find(i=>i.zones==='Торс' && i.ap==='2')!)
  c.items=[item]
  expect(protection(c).body).toBe(bonus+1)
  item.equipped=true
  expect(protection(c).body).toBe(bonus+3)
  item.zones=['leftLeg']
  expect(protection(c).leftLeg).toBe(bonus+2)
  expect(protection(c).body).toBe(bonus+1)
  item.quantity=0
  expect(protection(c).leftLeg).toBe(bonus+0)
})

it('суммирует слои с учётом износа и сохраняет повреждения после поломки',()=>{
  const c=exampleFourth()
  const b=Math.floor(current(c,'t')/10)
  const base=fromBook(items.find(i=>i.zones==='Торс' && i.ap==='2')!)
  c.items=[{...base,equipped:true,quantity:3,zones:['body','head'],wear:{body:1,head:3}},
    {...base,equipped:true},base]
  expect(protection(c)).toMatchObject({body:b+3,head:b})
  c.items[0].broken=true
  const restored=importJSON(exportJSON(c))
  expect(protection(restored).body).toBe(b+2)
  restored.items[0].broken=false
  expect(protection(restored).body).toBe(b+3)
})

it('распознаёт старое имущество без потери заметок',()=>{
  const old={name:'Армет',quantity:1,weight:2,notes:'Броня · Латы · Мои заметки'}
  expect(gear(old)).toMatchObject({...old,category:'armour',zones:['head']})
})

it('показывает 26 общих навыков, изученные специализации и доступные броски',()=>{
  const c=exampleFourth()
  const item=fromBook(items.find(i=>i.source==='item-ranged-weapon')!)
  c.skills=[{name:item.skill!,level:0,basic:false,stat:'bs'}]
  expect(weaponTarget(c,item)).toBeNull()
  expect(sheetSkills(c)[1]).toHaveLength(0)
  c.skills[0].level=7
  expect(weaponTarget(c,item)).toBe(current(c,'bs')+7)
  const [common,special]=sheetSkills(c)
  expect(common).toHaveLength(26)
  expect(special).toEqual(c.skills)
  expect(damageText(c,{...item,damage:'+РС+2'})).toContain('(5)')
})

it('сохраняет персонализацию, цену и эффекты при экспорте',()=>{
  const c=exampleFourth()
  c.gender='Мужской'
  c.personal={height:'178',build:'',eyes:'Карие',hair:'',marks:'',hand:'',faith:'',family:'',personality:'',fears:'',path:'',team:'',teamShort:'',teamLong:'',psyche:''}
  c.items=[{...c.items[0],type:'Одежда',price:'2 кроны',features:'Счастливая'}]
  expect(importJSON(exportJSON(c))).toMatchObject({gender:c.gender,personal:c.personal,items:c.items})
})
it('распаковывает штучные наборы, сохраняя вес и цену упаковки',()=>{
  const get=(name:string)=>fromBook(items.find(t=>t.name===name)!)
  expect(get('Пуля и порох (12 штук)')).toMatchObject({name:'Пуля и порох',quantity:12,price:'0 КР 3/3 за 12 шт.'})
  expect(get('Кошки (2 штук)')).toMatchObject({name:'Кошки',quantity:2,weight:0.5})
  expect(get('Верёвка (10 ярдов)')).toMatchObject({name:'Верёвка (10 ярдов)',quantity:1})
})
