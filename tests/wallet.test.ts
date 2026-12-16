import {it,expect} from 'vitest'
import {transaction} from '../src/wallet'
import {exampleFourth} from '../src/fourth'
import {exportJSON,importJSON} from '../src/model'

const c={...exampleFourth(),gold:1,silver:20,copper:12}
it('меняет только соседние номиналы по стандартному курсу',()=>{
  expect(transaction(c,'gold','exchange')).toBeNull()
  expect(transaction(c,'copper','split')).toBeNull()
  expect(transaction(c,'gold','split')?.next).toEqual({gold:0,silver:40,copper:12})
  expect(transaction(c,'silver','exchange')?.next).toEqual({gold:2,silver:0,copper:12})
  expect(transaction(c,'silver','split')?.next).toEqual({gold:1,silver:19,copper:24})
  expect(transaction(c,'copper','exchange')?.next).toEqual({gold:1,silver:21,copper:0})
})
it('сохраняет оба пользовательских курса в JSON',()=>{
  const custom=importJSON(exportJSON({...c,silverPerGold:5,copperPerSilver:8}))
  expect(transaction(custom,'silver','exchange')?.next.silver).toBe(15)
  expect(transaction(custom,'silver','split')?.next.copper).toBe(20)
})
it('проверяет суммы, нехватку монет и переполнение при обмене',()=>{
  expect(transaction(c,'gold','subtract',2)?.error).toBeTruthy()
  expect(transaction(c,'silver','add',0)).toBeNull()
  expect(transaction(c,'silver','add',3)?.next.silver).toBe(23)
  expect(transaction({...c,copper:11},'copper','exchange')?.error).toBeTruthy()
  expect(transaction({...c,silver:999999},'gold','split')?.error).toBeTruthy()
})
