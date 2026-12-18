import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {QualityFields,qualityLabel,qualityOptions,removeQuality,selectedQualities} from '../src/QualityFields'
import {findQuality,qualities} from '../src/Qualities'
import {combinedFeatures} from '../src/gear'
import {itemLoad} from '../src/load'
import {gearFields} from '../src/GearFields'
import {exportJSON,importJSON} from '../src/model'
import {exampleFourth} from './fixtures'

it('предлагает общие и профильные свойства и распознаёт все 52 после добавления',()=>{
  const categories=['other','melee','ranged','ammo','armour'] as const
  const all=new Set(categories.flatMap(category=>
    [true,false].flatMap(flaw=>qualityOptions(category,flaw))))
  expect(all.size).toBe(qualities.length)
  for(const q of all){
    const text=qualityLabel(q,q.id===41?'50':q.id===42?'8':'2')
    expect(findQuality(text)?.id,q.name).toBe(q.id)
  }
  expect(qualityOptions('other',false).every(q=>q.detail==='Общее достоинство')).toBe(true)
  expect(qualityOptions('armour',true).map(q=>q.name)).toContain('Неполная')
  expect(qualityOptions('ammo',true).map(q=>q.name)).toContain('Опасное')
  expect(qualityOptions('melee',false).map(q=>q.name)).not.toContain('Забрало')
})
it('проверяет уровни, защиту и поправки боеприпасов',()=>{
  const label=(name:string,value:string,plus=false)=>qualityLabel(findQuality(name)!,value,plus)
  expect(label('Прочный','3')).toBe('Прочный х3')
  expect(label('Оберегаемая','8')).toBe('Оберегаемая (8+)')
  expect(label('Оберегаемая','6')).toBe('')
  expect(label('Паукорожденный','81')).toBe('')
  expect(label('Щит','-2')).toBe('')
  const item={name:'Ружьё',weight:2,quantity:1,notes:''}
  expect(combinedFeatures({...item,features:'Разброс (2)'},{...item,features:label('Разброс','3',true)})).toBe('Разброс (5)')
})
it('не дублирует готовые свойства и сохраняет произвольный текст при удалении',()=>{
  const text='Гибкое, Прочный х2 · Бонус, если щит поднят.\nОсобая отделка'
  const html=renderToStaticMarkup(<QualityFields category="armour" initial={text}/>)
  expect(html).toContain('Убрать свойство · Гибкое')
  expect(html).not.toContain('>Гибкая</option>')
  const selected=selectedQualities(text)
  expect(selected).toHaveLength(2)
  const rest=removeQuality(text,selected[1].index)
  expect(removeQuality(rest,0)).toBe('Бонус, если щит поднят.\nОсобая отделка')
})
it('сохраняет свойства через форму и JSON и применяет поправку к нагрузке',()=>{
  const data=new FormData()
  data.set('features','Вместимость 4 · Облегчённый')
  data.set('category','other')
  const c=exampleFourth()
  c.items=[{name:'Ящик',quantity:1,notes:'',weight:3,...gearFields(data)}]
  const item=importJSON(exportJSON(c)).items[0]
  expect(item.features).toBe(data.get('features'))
  expect(itemLoad(item)).toBe(2)
})
