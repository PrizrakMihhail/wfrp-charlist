import {it,expect} from 'vitest'
import {renderToStaticMarkup} from 'react-dom/server'
import {ClassicSheet} from '../src/ClassicSheet'
import {exampleFourth} from '../src/fourth'
import {protection} from '../src/gear'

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
