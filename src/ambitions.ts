import type { Character } from './model'
import { record, today } from './experience'

export const ambitions = {
  shortGoal: {group:'Личная', term:'Краткосрочная', reward:50},
  longGoal: {group:'Личная', term:'Долгосрочная', reward:500},
  teamShort: {group:'Командная', term:'Краткосрочная', reward:50},
  teamLong: {group:'Командная', term:'Долгосрочная', reward:500},
} as const
export type Goal = keyof typeof ambitions

export function goalText(c:Character,key:Goal){
  return (key==='shortGoal'||key==='longGoal'?c.fourth?.[key]:c.personal?.[key])?.trim()??''
}

function setGoal(c:Character,key:Goal,value:string):Character {
  if(!c.fourth) throw new Error('Амбиции доступны для 4-й редакции.')
  if(key==='shortGoal'||key==='longGoal') return {...c,fourth:{...c.fourth,[key]:value}}
  const personal=c.personal??{
    height:'',build:'',eyes:'',hair:'',hand:'',marks:'',faith:'',family:'',personality:'',
    fears:'',path:'',team:'',teamShort:'',teamLong:'',psyche:'',
  }
  return {...c,personal:{...personal,[key]:value}}
}

export function saveGoal(c:Character,key:Goal,value:string){
  if(!value.trim()) throw new Error('Опишите амбицию.')
  return setGoal(c,key,value.trim())
}

export function resolveGoal(c:Character,key:Goal,action:'complete'|'abandon'){
  const comment=goalText(c,key)
  if(!comment) throw new Error('Эта амбиция уже не активна.')
  const cleared=setGoal(c,key,'')
  if(action==='abandon') return cleared
  const {group,term,reward}=ambitions[key]
  return record(cleared,{
    date:today(),kind:'income',amount:reward,comment,
    title:group+' '+term.toLowerCase()+' амбиция выполнена',
  })
}
