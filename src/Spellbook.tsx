import {useState} from 'react'
import {BookOpen, BookPlus, Search, Star, Plus} from 'lucide-react'
import {allowed, useContent} from './content'
import {castingValue, isSpell, MagicCard, magicInfo, spellCatalogue, type Spell} from './MagicList'
import {Edit, Panel, type SheetProps} from './ui'

type Props=Pick<SheetProps,'c'|'save'> & {edit:(index:number)=>void}
type Row={entry:Spell; index?:number}
const modes={mine:'Мои',learned:'Наизусть',book:'Гримуар',stars:'Избранное',all:'Справочник'}
type Mode=keyof typeof modes
const normalize=(value:string)=>value.toLowerCase().replaceAll('ё','е').trim()
const byName=(a:string,b:string)=>a.localeCompare(b,'ru')

export function filterSpells(rows:Row[],query:string,school:string,source:string,sort:string){
  const term=normalize(query)
  return rows.filter(({entry})=>{
    const info=magicInfo(entry)
    if(school&&info?.group!==school||source&&info?.book!==source) return false
    return !term||normalize([entry.name,entry.notes,info?.en,info?.description,info?.range,info?.duration,
      info?.target,info?.book,info?.group].join(' ')).includes(term)
  }).sort(({entry:a},{entry:b})=>(sort==='casting'?castingValue(a)-castingValue(b):0)||byName(a.name,b.name))
}

export function Spellbook({c,save,edit}:Props){
  const content=useContent()
  const mine:Row[]=c.spells.map((entry,index)=>({entry,index})).filter(row=>isSpell(row.entry))
  const [mode,setMode]=useState<Mode>('mine')
  const [query,search]=useState('')
  const [school,setSchool]=useState('')
  const [source,setSource]=useState('')
  const [sort,setSort]=useState('name')
  const [limit,setLimit]=useState(24)
  const [view,setView]=useState<Row>()
  const [error,setError]=useState('')
  const [message,setMessage]=useState('')
  const known=new Map(mine.map(row=>[magicInfo(row.entry)?.key,row]))
  const catalogue=spellCatalogue.filter(t=>allowed(t,content))
  const groups={
    mine,
    learned:mine.filter(r=>!r.entry.grimoire),
    book:mine.filter(r=>r.entry.grimoire),
    stars:mine.filter(r=>r.entry.favorite),
    all:catalogue.map(t=>known.get(t.key)??{entry:{name:t.name,casting:t.casting??0,magicKey:t.key,notes:''}}),
  }
  const pool=groups[mode]
  const choices=(key:'group'|'book')=>[...new Set(pool.flatMap(({entry})=>{
    const info=magicInfo(entry)
    return info?[info[key]]:[]
  }))].sort(byName)
  const schools=choices('group'),sources=choices('book')
  const rows=filterSpells(pool,query,school,source,sort)
  function reset(next:Mode){
    setMode(next);search('');setSource('');setSchool('');setLimit(24);setMessage('');setError('')
  }
  function close(){setView(undefined);setError('')}
  function update({entry,index}:Row,changes:Partial<Pick<Spell,'grimoire'|'favorite'>>){
    const spells=[...c.spells]
    spells[index??spells.length]={...entry,...changes}
    try {save({...c,spells})}
    catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить заклинание.');return}
    close()
    if(index!==undefined&&mode!=='all'&&(changes.grimoire!==undefined||mode==='stars')) reset(mode)
    setMessage(changes.favorite!==undefined?'':'«'+entry.name+'» · '+(changes.grimoire?'В гримуаре':'Выучено наизусть'))
  }
  return <Panel className="spellbook" title="Книга заклинаний" icon={BookOpen}
    action={<button className="quiet" onClick={()=>edit(c.spells.length)}><Plus/>Добавить</button>}>
    <div className="options" role="group" aria-label="Раздел книги">
      {(Object.keys(modes) as Mode[]).map(key=><button key={key} aria-pressed={mode===key}
        onClick={()=>reset(key)}>{modes[key]} <span>{groups[key].length}</span></button>)}
    </div>
    {!!pool.length&&<div className="book-filters">
      <label className="search"><Search/><input type="search" aria-label="Поиск заклинаний" placeholder="Название, эффект, заметки…"
        value={query} onChange={e=>{search(e.target.value);setLimit(24);setMessage('')}}/></label>
      <select aria-label="Школа магии" value={school} onChange={e=>{setSchool(e.target.value);setLimit(24)}}>
        <option value="">Все школы</option>{schools.map(s=><option key={s}>{s}</option>)}
      </select>
      <select aria-label="Источник заклинаний" value={source} onChange={e=>{setSource(e.target.value);setLimit(24)}}>
        <option value="">Все книги</option>{sources.map(s=><option key={s}>{s}</option>)}
      </select>
      <select aria-label="Порядок заклинаний" value={sort} onChange={e=>setSort(e.target.value)}>
        <option value="name">По названию</option><option value="casting">По порогу</option>
      </select>
    </div>}
    <div className="book-status" role="status">
      {!!pool.length&&<span>Найдено {rows.length} из {pool.length}</span>}
      {message&&<span>{message}</span>}
      {(query||source||school)&&<button className="quiet" onClick={()=>reset(mode)}>Сбросить фильтры</button>}
    </div>
    {!view&&error&&<p role="alert" className="error">{error}</p>}
    {!rows.length&&!pool.length&&<div className="empty-list">
      <p className="hint">{mode==='stars'?'Отметьте звёздочкой заклинание в личной книге.':
        mode==='mine'?'Откройте заклинание в справочнике, чтобы записать его в гримуар или отметить выученным.':'В этом разделе пока нет заклинаний.'}</p>
      <button className="outline" onClick={()=>reset(mode==='stars'&&mine.length?'mine':'all')}>
        {mode==='stars'&&mine.length?'Мои заклинания':'Открыть справочник'}</button>
    </div>}
    <div className="book-rows">
      {rows.slice(0,limit).map(row=>{
        const {entry,index}=row
        const info=magicInfo(entry)
        const status=index===undefined?'':entry.grimoire?'Гримуар':'Наизусть'
        return <div className="pack-row" key={index??entry.magicKey}>
          <button className="magic-summary" aria-haspopup="dialog" onClick={()=>{setError('');setView(row)}}>
            <span><b>{entry.name}</b><small>{info?.group??'Своя запись'}</small>
              {mode==='all'&&<small>{info?.book}</small>}
            </span>
            <span className="book-threshold">Порог {castingValue(entry)}{status&&<small>{status}</small>}</span>
          </button>
          {index===undefined?<button className="icon" title="В гримуар" aria-label={'В гримуар · '+entry.name}
            onClick={()=>update(row,{grimoire:true})}><BookPlus/></button>:<>
            <button className="icon" aria-label={'Избранное · '+entry.name} title="Избранное" aria-pressed={!!entry.favorite}
              onClick={()=>update(row,{favorite:!entry.favorite})}><Star fill={entry.favorite?'currentColor':'none'}/></button>
            <Edit what={'заклинание «'+entry.name+'»'} onClick={()=>edit(index)}/>
          </>}
        </div>
      })}
    </div>
    {rows.length>limit&&<button className="outline" onClick={()=>setLimit(limit+24)}>Показать ещё</button>}
    {view&&<MagicCard entry={view.entry} fourth close={close}>
      <div className="book-actions">
        {(view.index===undefined||!view.entry.grimoire)&&<button className="outline" onClick={()=>update(view,{grimoire:true})}>
          <BookPlus/>{view.index===undefined?'В гримуар':'Только в гримуаре'}</button>}
        {(view.index===undefined||view.entry.grimoire)&&<button className="primary" onClick={()=>update(view,{grimoire:false})}>Отметить выученным</button>}
      </div>
      <small className="hint">Опыт учитывается вручную.{!view.entry.grimoire&&' При чтении из гримуара порог удваивается.'}</small>
      {error&&<p role="alert" className="error">{error}</p>}
    </MagicCard>}
  </Panel>
}
