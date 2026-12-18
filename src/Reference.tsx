import {allowed,useContent} from './content'
import { catalogueType, catalogueTypes, fromBook, packSize } from './gear'
import { MagicCard, magicInfo } from './MagicList'
import { TalentCard } from './TalentList'
import { Qualities, qualityText } from './Qualities'
import { useState } from 'react'
import { Library, Search, Plus, ExternalLink } from 'lucide-react'
import items from './data/4e/items.json'
import magic from './data/4e/magic.json'
import reference from './data/4e/reference.json'
import talents from './data/4e/talents.json'
import levels from './data/4e/levels.json'
import careers from './data/4e/careers.json'
import peoples from './data/4e/peoples.json'
import profiles from './data/4e/profiles.json'
import skills from './data/4e/skills.json'
import tables from './data/4e/tables.json'
import { fourthKeys, recalc, type Character, type Attribute } from './model'
import { names4 } from './fourth'
import { Panel, type SheetProps } from './ui'

const headings: Record<string, string> = {
  spiece: 'Народы', 'spiece-attribute': 'Параметры народов', characteristic: 'Характеристики',
  'career-class': 'Классы', career:'Карьеры', 'career-table': 'Таблицы карьер',
  'career-level':'Ступени карьер', skill:'Навыки', talent:'Таланты', motivation:'Мотивации',
  'star-sign':'Звёздные знаки', endeavour:'Затеи', 'school-of-magic':'Школы магии', spell:'Заклинания',
  god:'Боги и культы', blessing:'Благословения', miracle:'Чудеса', rune:'Руны',
  ...catalogueTypes, quality:'Качества предметов', 'item-type':'Типы предметов',
  'creature-trait':'Черты существ', mutation:'Мутации', diseas:'Болезни', symptom:'Симптомы',
  condition:'Состояния', psychology:'Психические особенности',
}
type Kind = 'items' | 'spells' | 'talents'
type Record4 = {
  id: number; source: string; name: string; book: string; detail: string; kind?: Kind
  magicGroup?:string; itemType?:string; weight?: number | null; casting?: number | null; en?: string
}
const join = (...values: (string | undefined)[]) => values.filter(Boolean).join(' · ')
const careerById = new Map(careers.map(job => [job.id, job]))
const entries: Record4[] = [
  ...peoples.map(p => ({ ...p, source:'spiece', detail:join(p.skills, p.talents) })),
  ...profiles.map(p => ({ ...p, source:'spiece-attribute', detail:join(
    fourthKeys.map(k => names4[k][0] + ' ' + p.base[k] + '+2к10').join(', '),
    'Скорость ' + p.movement,'Судьба ' + p.fate, 'Упорство ' + p.resilience, 'Доп. пункты ' + p.extra) })),
  ...careers.map(job => ({ ...job, source:'career', detail:join(job.group, 'Заработок — ' + job.income,
    levels.filter(l => l.career === job.id).sort((a,b) => a.tier-b.tier).map(l => l.name).join(' → ')) })),
  ...tables.map(t => ({ ...t, source:'career-table', detail:t.ranges.map(([from,to,id]) =>
    (from === to ? from : from + '–' + to) + ' ' + careerById.get(id)!.name).join(' · ') })),
  ...levels.map(l => ({ ...l, source:'career-level', detail:join(careerById.get(l.career)?.name,
    'Ступень ' + l.tier, l.status, l.skills, l.talents, l.equipment) })),
  ...skills.map(s => ({ ...s, source:'skill', detail:join(names4[s.stat as Attribute][1],
    s.basic ? 'Базовый' : 'Профессиональный', s.group ? 'Группа навыков' : '') })),
  ...talents.map(t => ({ ...t, source:'talent', kind:t.table?undefined:'talents' as const,
    detail:t.table?'Таблица случайных талантов · стр. '+t.page:'Максимум — ' + (t.max==='Нет'?'без ограничения':t.max) })),
  ...reference.map(t => ({ ...t, detail:t.source==='quality'?join(t.detail,qualityText[t.id]):t.detail, kind: t.source === 'creature-trait' ? 'talents' as const : undefined })),
  ...items.map(t => ({ ...t, itemType:catalogueType(t), kind:'items' as const, detail:join(t.group,t.price,t.weight === null ? 'Вес не указан' : 'Вес ' + t.weight,
    t.capacity ? 'Вместимость ' + t.capacity : '', t.rarity, t.ap ? 'КБ ' + t.ap : '',t.zones,t.qualities,t.effect,t.damage && "Урон "+t.damage,t.reach&&(t.source==='item-ammunition'?'Дальность ':'')+t.reach) })),
  ...magic.map(t => ({ ...t, magicGroup:t.group, kind:'spells' as const, detail:join(t.group,
    t.casting === null ? '' : (t.source === 'rune' ? 'Требуется УУ ' : 'Порог ') + t.casting) })),
]

export function Reference({ c, save, kind, close }: Pick<SheetProps,'c'|'save'> & { kind?: Kind; close?: () => void }) {
  const [preview,setPreview]=useState<Record4>()
  const [query, search] = useState('')
  const [category, select] = useState('')
  const [school,setSchool]=useState('')
  const [types,setTypes] = useState<string[]>([])
  const [limit, setLimit] = useState(30)
  const [message, setMessage] = useState('')
  const content=useContent()
  const pool=entries.filter(e=>(!kind||e.kind===kind)&&(kind!=='spells'||e.source!=='spell')&&allowed(e,content)).map(e=>
    !content.legacy&&e.source==='career-class'
      ? {...e,detail:e.detail.replace(/[^,]+\(неактуально\),? */gi,' ')}
      : e)
  const sources = new Set(pool.map(e => e.source))
  const normalize = (s: string) => s.toLowerCase().replaceAll('ё', 'е')
  const term = normalize(query.trim())
  const itemTypes = [...new Set(items.filter(t=>allowed(t,content)).map(catalogueType))].sort((a,b)=>a.localeCompare(b,'ru'))
  const groups=(row:typeof magic[number])=>row.source==='blessing'?row.group.split(', '):[row.group]
  const schools=[...new Set(magic.filter(t=>t.source===category).flatMap(groups))].sort((a,b)=>a.localeCompare(b,'ru'))
  const results = pool.filter(e => (!school || (e.source==='blessing'?e.magicGroup?.split(', ').includes(school):e.magicGroup===school)) && (!category || category === e.source) && (!types.length || types.includes(e.itemType??""))
    && (!term || normalize([e.name,e.en,e.itemType,e.detail,e.book].join(' ')).includes(term)))
  function add(e: Record4, quantity?:number) {
    const notes = join(headings[e.source],e.detail)
    const name = e.name
    let updated: Character
    if (e.source === 'skill') {
      if (c.skills.some(s => normalize(s.name) === normalize(name))) return setMessage('Навык уже в листе. Изменить повышения можно в разделе «Навыки».')
      const { stat, basic } = skills.find(s => s.id === e.id)!
      updated = { ...c, skills: [...c.skills, { name, stat: stat as Attribute, basic, level: 1 }] }
    }
    else if (e.kind === 'items') {
      const item=fromBook(items.find(i=>i.source===e.source && i.id===e.id)!)
      if(quantity!==undefined) item.quantity=quantity
      updated={...c,items:[...c.items,item]}
    }
    else if (e.kind === 'spells') {
      const magicKey=e.source+'/'+e.id
      if(e.source==='spell'&&c.spells.some(s=>magicInfo(s)?.key===magicKey)) return setMessage('Это заклинание уже есть в книге персонажа.')
      updated = { ...c, spells: [...c.spells, { name, notes:'', magicKey, casting: e.casting ?? 0 }] }
    }
    else if (e.kind === 'talents') updated = recalc({ ...c, talents: [...c.talents, {
      name, active:c.fourth?.autoTalents&&e.source==='talent'?false:undefined, notes:e.source==='talent'?'':notes, rank: 1, trait: e.source === 'creature-trait',
    }] })
    else if (['condition','mutation','diseas','symptom','psychology'].includes(e.source)) {
      updated = { ...c, fourth: { ...c.fourth!, effects: [c.fourth!.effects, name].filter(Boolean).join(', ') } }
    } else return
    try {
      save(updated)
      setMessage('В лист добавлено «' + name + '».')
      close?.()
    } catch { setMessage('Запись не сохранена. Проверьте размер листа и хранилище браузера.') }
  }
  return <div className="codex">
    <div className="toolbar">
      <label className="search"><Search /><input type="search" aria-label="Поиск по справочнику" placeholder={kind==='items'?'Название, тип, особенности…':'Название, школа, книга…'}
        value={query} onChange={e => {search(e.target.value); setLimit(30);setMessage('')}} /></label>
      {kind!=='items' && <select aria-label="Раздел справочника" value={category} onChange={e => {select(e.target.value);setSchool('');setLimit(30);setMessage('')}}>
        <option value="">Все разделы</option>
        {Object.keys(headings).filter(s => sources.has(s)).map(s => <option key={s} value={s}>{headings[s]}</option>)}
      </select>}
      {schools.length>0&&<select aria-label="Группа магии" value={school} onChange={e=>{setSchool(e.target.value);setLimit(30);setMessage('')}}>
        <option value="">{category==='spell'?'Все школы':category==='rune'?'Все типы рун':'Все боги'}</option>
        {schools.map(s=><option key={s}>{s}</option>)}
      </select>}
    </div>
    {kind==='items' && <div className="gear-filter" role="group" aria-label="Типы предметов">
      <button aria-pressed={!types.length} onClick={()=>{setTypes([]);setLimit(30)}}>Все типы</button>
      {itemTypes.sort((a,b)=>Number(types.includes(b))-Number(types.includes(a))).map(t=>
        <button key={t} aria-pressed={types.includes(t)} onClick={()=>{setTypes(types.includes(t)?types.filter(n=>n!==t):[...types,t]);setLimit(30)}}>{t}</button>)}
    </div>}
    <p className="hint" role="status">{message || 'Найдено записей — ' + results.length + '. Источник — 4ed.wfrp.su.'}</p>
    {results.slice(0,limit).map(e => <div className="entry" key={e.source + e.id}>
      <div className="description">
        {e.source==='talent'||e.kind==='spells'?<button className="talent-preview" aria-haspopup="dialog" onClick={()=>setPreview(e)}><b>{e.name}</b></button>:<b>{e.name}</b>}
        {e.source === 'career-table' ? <details><summary>Диапазоны бросков</summary>{e.detail}</details> : e.detail && <span>{e.kind==='items'?<Qualities text={e.detail}/>:e.detail}</span>}
        <small>{e.itemType ?? headings[e.source]} · {e.book}</small>
      </div>
      {e.kind==='items'?<form className="item-quantity" onSubmit={event=>{
        event.preventDefault()
        add(e,Number(new FormData(event.currentTarget).get('quantity')))
      }}>
        <label>Количество<input name="quantity" type="number" inputMode="numeric" min="1" max="999999" step="1" required
          aria-label={'Количество · '+e.name} defaultValue={packSize(e.name)} onFocus={event=>event.currentTarget.select()}/></label>
        <button className="icon" aria-label={'Добавить в лист · '+e.name+' · '+e.itemType} title="Добавить в инвентарь"><Plus/></button>
      </form>:(e.kind || ['skill','condition','mutation','diseas','symptom','psychology'].includes(e.source)) &&
        <button className="icon" aria-label={'Добавить в лист · ' + e.name + ' · ' + (e.itemType ?? headings[e.source])} title={e.source === 'skill' ? 'Добавить с одним повышением' : 'Добавить в лист'} onClick={() => add(e)}><Plus /></button>}
      <a className="icon" href={'https://4ed.wfrp.su/' + e.source + '/view/' + e.id} aria-label={'Источник · ' + e.name}
        title="Открыть на 4ed.wfrp.su" target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /></a>
    </div>)}
    {preview?.kind==='spells'?<MagicCard fourth entry={{name:preview.name,casting:preview.casting??0,notes:'',magicKey:preview.source+'/'+preview.id}} close={()=>setPreview(undefined)}/>:preview&&<TalentCard entry={{name:preview.name,notes:''}} fourth preview close={()=>setPreview(undefined)}/>}
    {limit < results.length && <button className="outline" onClick={() => setLimit(limit + 30)}>Показать ещё</button>}
  </div>
}

export function Handbook(props: SheetProps) {
  return <Panel title="Справочник 4-й редакции" icon={Library}><Reference {...props} /></Panel>
}
