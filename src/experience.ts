import { current, fourthKeys, recalc, type Attribute, type Character, type Skill } from './model'
import { careerInfo, careerSkills, catalogue4, names4, splitSkills } from './fourth'
import { learnableTalents as talents, talentInfo } from './talentEffects'
import magic from './data/4e/magic.json'
import skills from './data/4e/skills.json'

export type Entry = NonNullable<Character['xpLog']>[number]
export function today(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
export function journal(c: Character): Entry[] {
  if (c.xpLog) return c.xpLog
  const date = c.updatedAt.slice(0,10)
  const rows: Entry[] = []
  if (c.xp) rows.push({ date, amount:c.xp, title:'Получено до начала учёта', kind:'income', comment:'' })
  if (c.spentXP) rows.push({ date, amount:c.spentXP, title:'Потрачено до начала учёта', kind:'expense', comment:'' })
  return rows
}
export function record(c: Character, entry: Entry, index = -1): Character {
  if(entry.standardCost!==undefined&&!entry.comment.trim()) throw new Error('Поясните изменение цены в комментарии.')
  const xpLog = [...journal(c)]
  if (index < 0) xpLog.push(entry)
  else {
    const old = xpLog[index]
    if (!old || old.kind !== entry.kind || (old.kind !== 'income' && old.kind !== 'expense' && old.amount !== entry.amount))
      throw new Error('Стоимость проведённого повышения изменить нельзя.')
    xpLog[index] = entry
  }
  let xp = 0, spentXP = 0
  for (const e of xpLog) {
    if (e.kind === 'income') xp += e.amount
    else spentXP += e.amount
  }
  if (spentXP > xp) throw new Error('Не хватает ' + (spentXP-xp) + ' опыта. Уже потрачено ' + spentXP + ' из ' + xp + '.')
  if (xp > 999999) throw new Error('Общий опыт превышает 999 999.')
  return { ...c, xpLog, xp, spentXP }
}

export type Kind = 'stat' | 'skill' | 'talent'
export type Mode = 'career' | 'outside' | 'training' | 'bonus'
export const modes = { career:'По карьере', outside:'Вне карьеры', training:'Обучение', bonus:'Бесплатно' }
export function sourceText(entry:Entry) {
  if(entry.kind!=='advance'&&entry.kind!=='bonus') return ''
  const {career,level}=careerInfo(entry.levelId??0)
  const sources={...modes,start:'При создании',transition:'Переход'}
  return [entry.source?sources[entry.source]:'Источник не указан',
    career&&level?career.name+' · '+level.tier+'. '+level.name:entry.levelId===0?'Без карьеры':'Карьера не указана',
    entry.standardCost!==undefined?'По решению ведущего вместо '+entry.standardCost+' опыта':''].filter(Boolean).join(' · ')
}
export type PurchaseOptions={preview?:boolean;customCost?:number}
// Only projections may exceed the current budget. The real journal always goes through record().
export function purchase(c:Character,entry:Entry,{preview,customCost}:PurchaseOptions){
  if(customCost!==undefined){
    if(!entry.comment.trim()) throw new Error('Поясните изменение цены в комментарии.')
    if(!Number.isInteger(customCost)||customCost<0||customCost>999999) throw new Error('Проверьте согласованную цену.')
    entry={...entry,standardCost:entry.amount,amount:customCost,kind:customCost?'advance':'bonus'}
  }
  if(!preview) return record(c,entry)
  return {...c,spentXP:c.spentXP+entry.amount,xpLog:[...journal(c),entry]}
}
export const kinds = { stat:'Характеристики', skill:'Навыки', talent:'Таланты' }
export type Choice = { name:string; level:number; career:boolean; key?:Attribute; skill?:Skill; max?:number }
const rates = {
  stat:[25,30,40,50,70,90,120,150,190,230,280,330,390,450,520],
  skill:[10,15,20,30,40,60,80,110,140,180,220,270,320,380,440],
}
export function price(kind:Kind, level:number, steps:number, mode:Mode, name='') {
  if (mode === 'bonus') return 0
  if (kind === 'talent' && mode === 'outside') throw new Error('Для таланта вне карьеры выберите обучение.')
  const fixed = kind==='talent' ? talentInfo(name)?.costPerRank : undefined
  if (fixed !== undefined) return fixed*steps
  let cost = 0
  for (let i=level; i<level+steps; i++)
    cost += kind === 'talent' ? (i+1)*100 : rates[kind][Math.min(14,Math.floor(i/5))]
  return cost * (mode === 'outside' ? 2 : 1)
}

const norm = (name:string) => name.trim().toLowerCase().replaceAll('ё','е')
const base = (name:string) => norm(name.split(' (')[0])
const skillTemplates=new Map([...catalogue4].reverse().map(s=>[base(s.name),s]))
// The career uses «Тзинч», while the spell catalogue uses «Школа Тзинча».
function chaosSchool(name:string) {
  const school=norm(name).match(/\(\s*(?:школа\s+)?([^)]+)\)/)?.[1].trim()
  return school?.replace(/^(нургл|тзинч|слаанеш)а$/, '$1')
}
const chaosLimits=new Map<string,number>()
for(const spell of magic) {
  if(spell.source!=='spell'||!spell.group.startsWith('Магия Хаоса (')) continue
  const school=chaosSchool(spell.group)
  if(school) chaosLimits.set(school,(chaosLimits.get(school)??0)+1)
}
export function canSpecialize(kind:Kind, item:Choice) {
  if (item.level || kind==='stat') return false
  if (/\((люб|на выбор)/i.test(item.name)) return true
  if (kind==='skill') return skills.some(s=>s.group && s.name===item.name)
  return item.name.includes('(') && talents.some(t=>t.name===item.name)
}
export function talentMax(c:Character, name:string) {
  const talent = talentInfo(name)
  if (talent?.id===69) return chaosLimits.get(chaosSchool(name)??'')
  const cap = talent?.max
  if (!cap || cap === 'Нет') return
  if (Number(cap)) return Number(cap)
  return cap.split(' + ').reduce((n,part) => {
    const key = fourthKeys.find(k => 'Р'+names4[k][0] === part)
    if (!key) throw new Error('Неизвестный максимум таланта — '+part)
    return n + Math.floor(current(c,key)/10)
  },0)
}
export function choices(c:Character, kind:Kind):Choice[] {
  if (!c.fourth) return []
  const { career, level } = careerInfo(c.fourth.levelId)
  if (kind === 'stat') return fourthKeys.map(key => ({
    key, name:names4[key][1], level:c.stats[key]!.advances,
    career:!!career?.advances[key] && career.advances[key] <= level!.tier,
  }))
  const slots = kind === 'skill' ? careerSkills(c) : splitSkills(level?.talents ?? '')
  const existing = kind === 'skill' ? c.skills : c.talents.filter(t=>!t.trait)
  const job=slots.flatMap(slot=>{
    const parts=slot.match(/^(.+) \((.+ или .+)\)$/)
    if(!parts) return [slot]
    const options=parts[2].split(/, | или /).map(s=>parts[1]+' ('+s+')')
    // A specialisation learned before entering the career can fill this slot.
    const taken=options.find(option=>existing.some(s=>norm(s.name)===norm(option)&&('level' in s?s.level>0:true)))
    return taken?[taken]:options
  })
  const all = [...existing.map(s=>s.name), ...job, ...(kind === 'skill' ? catalogue4 : talents).map(t=>t.name)]
  const seen = new Set<string>()
  const rows:Choice[] = []
  for (const name of all) {
    if (!name || seen.has(norm(name)) || (kind==='talent'&&talentInfo(name)?.table)) continue
    seen.add(norm(name))
    const allowed = job.some(s => norm(s) === norm(name) ||
      (base(s) === base(name) && name.includes(' (') && /\((люб|на выбор)/i.test(s)))
    if (kind === 'skill') {
      const known = c.skills.find(s=>norm(s.name)===norm(name))
      const template = skillTemplates.get(base(name))
      if (known || template) rows.push({ name, career:allowed, level:known?.level ?? 0,
        skill:known ?? { ...template!, name, level:0 } })
    } else {
      const known = c.talents.find(t=>!t.trait && norm(t.name)===norm(name))
      rows.push({ name, career:allowed, level:known ? known.rank ?? 1 : 0, max:talentMax(c,name) })
    }
  }
  return rows.sort((a,b)=>a.name.localeCompare(b.name,'ru'))
}

export function advance(c:Character, kind:Kind, choice:Choice, steps:number, mode:Mode, comment:string, customName = '', options:PurchaseOptions={}) {
  if (!c.fourth || (mode === 'career' && !choice.career) || (mode === 'outside' && choice.career))
    throw new Error('Проверьте доступность повышения.')
  const name = customName.trim() || choice.name
  if (norm(name)!==norm(choice.name)) {
    const school=kind==='talent'&&talentInfo(name)?.id===69 ? chaosSchool(name) : undefined
    if (choices(c,kind).some(x=>norm(x.name)===norm(name) ||
      (school && talentInfo(x.name)?.id===69 && chaosSchool(x.name)===school)))
      throw new Error('Выберите существующую запись в списке.')
  }
  const next = choice.level + steps
  if (!Number.isInteger(steps) || steps<1 || next>999) throw new Error('Проверьте число повышений.')
  const maximum = kind==='talent' ? talentMax(c,name)??choice.max : choice.max
  if (mode !== 'bonus' && maximum !== undefined && next > maximum)
    throw new Error('Достигнут максимум таланта. Превысить его можно только по решению мастера.')
  const amount = price(kind,choice.level,steps,mode,name)
  const updated = purchase(c,{ kind:mode==='bonus'?'bonus':'advance', amount, comment, date:today(),
    source:mode,levelId:c.fourth.levelId,title:modes[mode]+' · '+name+' · '+choice.level+' → '+next },options)
  if (kind==='stat' && choice.key) {
    updated.stats = { ...c.stats, [choice.key]:{ ...c.stats[choice.key], advances:next } }
  } else if (kind==='skill' && choice.skill) {
    const index = c.skills.indexOf(choice.skill)
    updated.skills = [...c.skills]
    updated.skills[index<0 ? c.skills.length : index] = { ...choice.skill, name, level:next }
  } else if (kind==='talent') {
    const index = c.talents.findIndex(t=>!t.trait && norm(t.name)===norm(name))
    updated.talents = [...c.talents]
    updated.talents[index<0 ? c.talents.length : index] = { ...c.talents[index], active:index<0&&c.fourth.autoTalents?false:c.talents[index]?.active, notes:c.talents[index]?.notes ?? '', name, rank:next }
  } else throw new Error('Выберите повышение.')
  return recalc(updated)
}
