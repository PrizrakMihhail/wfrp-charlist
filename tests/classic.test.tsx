import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {ClassicSheet} from '../src/ClassicSheet'
import {PlayerSheet} from '../src/Player'
import {changeResource,labels} from '../src/SheetCounter'
import { exampleFourth } from './fixtures'
import {protection} from '../src/gear'

it('показывает счётчики ресурсов и вещей на обоих листах',()=>{
  const c=exampleFourth()
  c.items.push({name:'Дротик',category:'ranged',equipped:true,quantity:3,weight:0,notes:''})
  for(const Sheet of [ClassicSheet,PlayerSheet]){
    const html=renderToStaticMarkup(<Sheet c={c} save={()=>{}} roll={()=>{}}/>)
    for(const label of Object.values(labels)){
      if(Sheet===ClassicSheet&&(label==='Судьба'||label==='Упорство')){
        expect(html).not.toContain('aria-label="'+label)
      }else expect(html).toContain('aria-label="'+label+' +1"')
    }
    if(Sheet===ClassicSheet){
      const resources=html.split('<h3>Ресурсы</h3>')[1].split('</section>')[0]
      expect(resources).toContain('Изменить ресурсы')
      expect(resources).toContain('<dt>Судьба</dt><dd>'+c.fate+'</dd>')
      expect(resources).toContain('<dt>Упорство</dt><dd>'+c.fourth!.resilience+'</dd>')
      expect(resources).toContain('Преимущество +1')
      expect(html.match(/Преимущество \+1/g)).toHaveLength(1)
    }
    for(const item of c.items) expect(html).toContain('aria-label="Количество · '+item.name+' −1"')
  }
})

it('ограничивает ресурсы и учитывает таланты при изменении максимумов',()=>{
  const c=exampleFourth()
  c.fate=3
  c.fortune=3
  c.fourth!.resilience=2
  c.fourth!.resolve=2
  expect(changeResource(c,'resilience',1).fourth!.resolve).toBe(1)
  expect(c.fourth!.resolve).toBe(2)
  expect(changeResource(c,'advantage',5).fourth!.advantage).toBe(5)
  expect(()=>changeResource(c,'advantage',-1)).toThrow()
  expect(()=>changeResource(c,'wounds',c.maxWounds+1)).toThrow()
  expect(()=>changeResource(c,'fortune',4)).toThrow()
  c.talents.push({name:'Фортуна',rank:1,notes:''})
  expect(changeResource(c,'fate',1).fortune).toBe(2)
})

it('выводит данные персонажа и экипировки в двух частях классического листа',()=>{
  const c=exampleFourth()
  c.fourth!.shortGoal='Выбраться из города'
  c.skills.push({name:'Знание (Магия)',basic:false,stat:'int',level:5})
  c.items.push({name:'Шлем',quantity:1,category:'armour',weight:1,notes:'',equipped:true,ap:3,zones:['head'],wear:{head:1}})
  c.items.push(...Array.from({length:60},(_,i)=>({name:'Запись №'+i,weight:0,quantity:1,notes:''})))
  c.spells=[{name:'Альманах',magicKey:'spell/176',casting:4,notes:''}]
  const html=renderToStaticMarkup(<ClassicSheet c={c} save={()=>{}} roll={()=>{}}/>)
  expect(html.match(/class="classic-page"/g)).toHaveLength(2)
  expect(html).toContain('Выбраться из города')
  expect(html).toContain('Проверка · Знание (Магия) · 37')
  expect(html).toContain('Голова<b>'+protection(c).head+'</b>')
  expect(html).toContain('Запись №59')
  expect(html).toContain('Альманах')
  expect(html).toContain('1 день')
})
