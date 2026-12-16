import {it,expect} from 'vitest'
import {swipeStep} from '../src/tabSwipe'

const start={x:170,y:320,time:0}
it('перелистывает на одну вкладку в направлении жеста',()=>{
  expect(swipeStep(start,{x:40,y:345,time:200})).toBe(1)
  expect(swipeStep(start,{x:300,y:310,time:300})).toBe(-1)
})
it('игнорирует короткие, вертикальные, диагональные и затяжные жесты',()=>{
  for(const end of [{x:140,y:320,time:90},{x:240,y:120,time:200},{x:70,y:400,time:200},{x:60,y:320,time:900}]){
    expect(swipeStep(start,end)).toBe(0)
  }
})
