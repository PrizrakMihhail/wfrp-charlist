import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {RaceFields,Identity,startingResources} from '../src/Editors'
import profiles from '../src/data/4e/profiles.json'
import {finishCreation,StartingChoices} from '../src/StartingChoices'
import {createFourth,exportJSON,importJSON} from '../src/model'
import peoples from '../src/data/4e/peoples.json'

const fields=(race:string,editing=false)=>renderToStaticMarkup(<RaceFields race={race} editing={editing} change={()=>{}}/>)

it('прибавляет распределённые очки к базе каждой стандартной расы ровно один раз',()=>{
  for(const p of profiles){
    for(let n=0;n<=p.extra;n++){
      expect(startingResources(p,n,p.extra-n)).toEqual({fate:p.fate+n,resilience:p.resilience+p.extra-n})
    }
    expect(()=>startingResources(p,0,0)).toThrow()
    expect(()=>startingResources(p,p.extra,1)).toThrow()
    expect(()=>startingResources(p,-1,p.extra+1)).toThrow()
  }
})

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
  for(const edition of [2,4] as const){
    expect(form(edition)).toContain('Пользовательская раса')
    expect(form(edition)).not.toContain('<datalist')
  }
})

it('позволяет выбрать карьеру, навыки и таланты для своей расы и сохранить их в JSON',()=>{
  const c=createFourth('Мира',peoples[0].name)
  c.customRace=true
  c.race='Дети тумана'
  c.career='Охотник за головами'
  c.fourth!.levelId=226
  const data=new FormData()
  data.set('raceTalent0','Фортуна')
  data.set('raceTalent1','__custom')
  data.set('raceTalent1-detail','Голос тумана')
  data.set('raceSkill0','Знание')
  data.set('raceSkill0-detail','Краеведение')
  data.set('raceSkill3','__custom')
  data.set('raceSkill3-detail','Чтение следов')
  data.set('raceSkill3-stat','i')
  const gaps:string[]=[]
  const result=importJSON(exportJSON(finishCreation(c,data,gaps)))
  expect(result).toMatchObject({race:c.race,customRace:true,career:c.career,fourth:{levelId:226}})
  expect(result.skills).toMatchObject([{name:'Знание (Краеведение)',stat:'int',level:5},{name:'Чтение следов',stat:'i',level:3}])
  expect(result.talents.map(t=>t.name)).toEqual(['Фортуна','Голос тумана'])
  expect(result.items.length).toBeGreaterThan(0)
  expect(gaps.length).toBeGreaterThan(0)
  const edit=renderToStaticMarkup(<Identity edition={4} c={result} save={()=>{}} close={()=>{}}/>)
  expect(edit).toContain('value="Дети тумана"')
  expect(edit).toContain('Охотник за головами')
  data.set('raceSkill3-detail','Знание (Краеведение)')
  expect(()=>finishCreation(c,data,[])).toThrow(/Повторяются/)
})

it('не подставляет стандартные таланты при совпадении названия и поддерживает пропуск второй ступени',()=>{
  const c={...createFourth('Ива','Огры'),customRace:true}
  const empty=finishCreation(c,new FormData(),[])
  expect(empty.talents).toEqual([])
  expect(empty.skills).toEqual([])
  const html=renderToStaticMarkup(<StartingChoices c={c} save={()=>{}} close={()=>{}} cancel={()=>{}} back={()=>{}}/>)
  expect(html).toContain('Свой навык')
  expect(html).toContain('Свой талант')
  expect(html).not.toContain('Таланты народа')
})
