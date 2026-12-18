import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {RaceFields,Identity} from '../src/Editors'
import peoples from '../src/data/4e/peoples.json'

const fields=(race:string,editing=false)=>renderToStaticMarkup(<RaceFields race={race} editing={editing} change={()=>{}}/>)

it('показывает подрасы только выбранной расы и сохраняет исходное значение для каждого народа',()=>{
  for(const p of peoples){
    const html=fields(p.name,true)
    const variants=peoples.filter(v=>v.profile===p.profile)
    expect(html).toContain('selected="">'+p.profile+'</option>')
    expect(html).toContain('value="'+p.name+'"'+(variants.length===1?'':' selected=""'))
    expect(html.includes('Подраса')).toBe(variants.length>1)
    expect(html.match(/<option/g)).toHaveLength(8+(variants.length===1?0:variants.length))
  }
  expect(fields('Люди (рейкландцы)')).not.toContain('>клан ')
  expect(fields('Лесные эльфы')).toContain('Без подрасы')
  expect(fields('Полурослики (имперские)')).toContain('клан Ромстеров (ромовые души)')
})

it('сохраняет произвольное название при правке и оставляет создание 2e без подрас',()=>{
  expect(fields('Свой народ',true)).toContain('value="Свой народ"')
  const form=(edition:2|4)=>renderToStaticMarkup(<Identity edition={edition} close={()=>{}} save={()=>{}}/>)
  expect(form(4)).toContain('Подраса')
  expect(form(2)).not.toContain('Подраса')
})
