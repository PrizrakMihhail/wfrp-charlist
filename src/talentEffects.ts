import type {Attribute,Character} from './model'
import talents from './data/4e/talents.json'
import rules from './data/4e/talent-rules.json'

export type Talent=Character['talents'][number]
const texts:Record<number,{checks:string;description:string}>=rules
const norm=(s:string)=>s.trim().toLowerCase().replaceAll('ё','е')
const base=(s:string)=>norm(s.split('(')[0])
const catalogue=new Map(talents.map(t=>[base(t.name),{...t,...texts[t.id]}]))
export const talentInfo=(name:string)=>catalogue.get(base(name))
export const learnableTalents=talents.filter(t=>!t.table)

// Older sheets copied the catalogue maximum into the notes field.
export function talentNotes(t:Talent){
  const info=!t.trait&&talentInfo(t.name)
  if(info&&t.notes==='Таланты · Максимум — '+(info.id===69?'Нет':info.max)) return ''
  return t.notes
}

// These six passives were included before the activation controls existed.
const passive=new Set([21,44,51,119,135,153])
export function active(c:Character,t:Talent){
  if(!c.fourth||t.trait||t.rank===0) return false
  const info=talentInfo(t.name)
  if(info?.table) return false
  if(c.fourth.autoTalents&&t.active!==undefined) return t.active
  return passive.has(info?.id??0)
}

export function ranks(c:Character,id:number){
  if(!c.fourth||(!c.fourth.autoTalents&&!passive.has(id))) return 0
  return c.talents.reduce((n,t)=>talentInfo(t.name)?.id===id&&active(c,t)?n+(t.rank??1):n,0)
}

const initial:Record<Attribute,number>={ws:101,bs:74,s:118,t:48,i:102,ag:76,dex:66,int:123,wp:116,fel:149}
export function initialValue(c:Character,key:Attribute){
  return c.stats[key]!.base+(ranks(c,initial[key])?5:0)
}

// Scope of the "Проверки" line in each local record. Contextual tests need
// player confirmation. They never increase the target or turn failure into success.
const checks:Record<string,number[]>={
  'Артистизм':[2,3,54,71,174,195], 'Язык':[2,11,94,122],
  'Лидерство':[5,35,62,196], 'Рукопашный бой':[6,16,27,31,41,43,91,95,105,110,112,117,131,151,167,177,192],
  'Стрельба':[28,43,124,170], 'Наблюдательность':[8,67,83,132,158],
  'Атлетика':[9,64,87,96,155], 'Хладнокровие':[12,46,86,130,171], 'Скрытность':[20,104,121,138,169],
  'Сила':[21,176], 'Знание':[23,52,60], 'Ловкость рук':[27,53,59], 'Подкуп':[32],
  'Интуиция':[33,68,107,161], 'Обаяние':[34,45,50,100,111,125,128,140,166],
  'Верховая езда':[38,65,163], 'Запугивание':[40], 'Сценическое искусство':[42], 'Проворство':[42],
  'Кутёж':[50,184], 'Сплетничество':[50,84,166], 'Азартные игры':[53,59,134],
  'Интеллект':[55,108,185], 'Искусство':[56], 'Стойкость':[57,127,144],
  'Книжные изыскания':[61,122], 'Торговля':[63], 'Уклонение':[65,106,137],
  'Обращение с ловушками':[67], 'Ремесло':[70,72,97,142,150,179],
  'Хождение под парусом':[78,109,114,188], 'Сила воли':[80,186], 'Оценка':[82,134],
  'Плавание':[88,119], 'Лечение':[93,154], 'Гребля':[114,119], 'Усмирение животных':[126],
  'Лазание':[157], 'Инициатива':[143], 'Ориентирование':[159], 'Вождение':[163],
  'Концентрация':[165], 'Ковка рун':[187,189],
}
const general=new Set([13,36,77,90,115,136,145,146,152,160,164,173])
const direct=new Set([5,32,40,56,61,63,88,94,119,126,134,157,159,165,169,184,187,189,192])
const exact:Record<number,string>={
  20:'Скрытность (города)',41:'Рукопашный бой (кулачное)',97:'Ремесло (аптекарь)',
  121:'Скрытность (дикая природа)',138:'Скрытность (подземелья)',150:'Ремесло (аптекарь)',
  174:'Артистизм (пение)',195:'Артистизм (пение)',
}
const bySkill=new Map(Object.entries(checks).map(([skill,ids])=>[norm(skill),new Set(ids)]))
const reverse:Record<number,string>={
  20:'Скрытность (города)',50:'Кутёж',61:'Книжные изыскания',
  84:'Сплетничество',122:'Книжные изыскания',150:'Ремесло (аптекарь)',
}
export function flipSource(c:Character,name:string){
  if(!c.fourth?.autoTalents) return
  return c.talents.find(t=>{
    const skill=reverse[talentInfo(t.name)?.id??0]
    return skill&&norm(skill)===norm(name)&&active(c,t)
  })?.name
}

export function checkBonuses(c:Character,name:string){
  if(!c.fourth?.autoTalents) return []
  const ids=bySkill.get(base(name))
  return c.talents.flatMap((t,index)=>{
    if(!active(c,t)) return []
    const info=talentInfo(t.name)
    if(!info) return []
    const id=info.id
    if(!ids?.has(id)&&!general.has(id)) return []
    if(exact[id]&&norm(exact[id])!==norm(name)) return []
    const condition=id===111?'Обаяние при публичном выступлении':
      id===196?'Лидерство на корабле или в отношении экипажа':info.checks
    const automatic=direct.has(id)||!!exact[id]||(id===50&&base(name)==='кутеж')
    return [{index,name:t.name,rank:t.rank??1,condition,automatic}]
  })
}

export function effectSummary(t:Talent){
  const info=talentInfo(t.name)
  const n=t.rank??1
  const lines:Record<number,string>={
    21:'+'+2*n+' к пределу нагрузки',44:'+'+n+' к порогу скверны',51:'+'+n+' × рейтинг выносливости к здоровью',
    119:'+'+n+' к пределу нагрузки',135:'+'+n+' к максимуму решимости',153:'+'+n+' к максимуму удачи',
    26:'+1 к скорости',9:'+1 к скорости при беге',25:'+'+10*n+' к инициативе для очерёдности хода',
    75:'+'+n+' к урону в ближнем бою',139:'+'+n+' к урону в дистанционном бою',
    111:'+'+n+' УУ при публичном выступлении',
  }
  const stat=info&&Object.values(initial).includes(info.id)
  const summary=info?[stat?'+5 к начальной характеристике':lines[info.id],info.checks?'+'+n+' УУ при успешной проверке':''].filter(Boolean).join(' · '):''
  return summary||'Памятка в «Обзоре». Эффект применяется вручную.'
}
