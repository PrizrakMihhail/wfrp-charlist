import {transaction,type Balance,type Coin} from './wallet'
import { assignBag, bagSpace, unpack } from './load'
import { BagSelect, GearFields, gearFields } from './GearFields'
import { MagicList, magicInfo, magicVariants, spellThreshold, isSpell } from './MagicList'
import { Spellbook } from './Spellbook'
import { TalentList } from './TalentList'
import { InventoryList } from './InventoryList'
import { forgetAmmo, withAmmo, gear, protection, toughness } from './gear'
import { useState } from 'react'
import { Backpack, Coins, Delete, Dices, Minus, NotebookPen, Plus, ScrollText, Search, Shield,
  Sparkles, Medal, Trash2 } from 'lucide-react'
import { statKeys, fourthKeys, recalc, skillTarget, type Skill, type Character, type Attribute } from './model'
import { catalogue, zones } from './library'
import { careerSkills, labels2, names4, catalogue4, splitSkills } from './fourth'
import { Reference } from './Reference'
import {learnableTalents as talents4} from './talentEffects'
import peoples from './data/4e/peoples.json'
import talents from './data/talents.json'
import { Edit, Panel, Form, Modal, NumberField, field, num, type SheetProps } from './ui'

function DropEntry({ name, remove }: { name: string; remove: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const [error, setError] = useState('')
  function onRemove() {
    try { remove() }
    catch (e) { setError(e instanceof Error && e.name === 'Error' ? e.message : 'Не удалось сохранить изменения.') }
  }
  return confirm ? <><div className="split">
    <button type="button" className="quiet danger" onClick={onRemove}>Да, удалить запись</button>
    <button type="button" className="quiet" onClick={() => setConfirm(false)}>Оставить</button>
  </div>{error && <p className="error" role="alert">{error}</p>}</> : <button type="button" className="quiet danger" onClick={() => setConfirm(true)}>
    <Trash2 /> Удалить {name}</button>
}

const ranks = ['Не изучен', 'Изучен', 'Мастерство +10', 'Мастерство +20']
const normalized = (name: string) => name.trim().toLowerCase()
export function Skills({ c, save, roll }: SheetProps) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('Все')
  const [edit, setEdit] = useState<Skill>()
  const statNames = c.fourth ? names4 : labels2
  const pro = c.fourth ? 'Профессиональные' : 'Продвинутые'
  const jobSkills = careerSkills(c)
  const racial = c.customRace ? [] : splitSkills(peoples.find(p => p.name === c.race)?.skills ?? '')
  const suggestions = [...new Set([...jobSkills, ...racial])].flatMap(name => {
    const base = catalogue4.find(s => s.name === name.split(' (')[0])
    return base && name !== base.name ? [{ ...base, name }] : []
  })
  const list = c.fourth ? [...catalogue4, ...suggestions] : catalogue
  const known = new Set(c.skills.map(s => normalized(s.name)))
  const rows = [...c.skills, ...list.filter(s => !known.has(normalized(s.name))).map(s => ({ ...s, level: 0 }))]
    .filter(s => s.name.toLowerCase().includes(search.trim().toLowerCase()))
    .filter(s => filter === 'Все' || (filter === 'Изученные' ? s.level > 0 : filter === 'Карьера'
      ? jobSkills.includes(s.name) : filter === 'Народ' ? racial.includes(s.name) : (filter === 'Базовые') === s.basic))
  const index = c.skills.findIndex(s => s === edit)
  const close = () => setEdit(undefined)
  function commit(data: FormData) {
    const name = field(data, 'name')
    if (!name) throw new Error('Введите название навыка.')
    if (c.skills.some((s, i) => normalized(s.name) === normalized(name) && i !== index))
      throw new Error('Этот навык уже есть в листе.')
    const entry = { name, stat: field(data, 'stat') as Attribute, basic: field(data, 'kind') === 'basic', level: num(data, 'level') }
    const skills = [...c.skills]
    skills[index === -1 ? skills.length : index] = entry
    save({ ...c, skills })
  }
  return <Panel title="Навыки" icon={ScrollText} action={<button className="quiet"
    onClick={() => setEdit({ name: '', stat: 'int', basic: false, level: 1 })}><Plus />Свой навык</button>}>
    <div className="toolbar">
      <label className="search"><Search /><input type="search" aria-label="Поиск навыка" placeholder="Найти навык" value={search} onChange={e => setSearch(e.target.value)} /></label>
      <div className="options">{['Все', 'Изученные', 'Базовые', pro, ...(c.fourth ? ['Карьера','Народ'] : [])].map(name =>
        <button key={name} onClick={() => setFilter(name)} aria-pressed={name === filter}>{name}</button>)}</div>
    </div>
    <div className="skills">
      {rows.map((s, i) => {
        const target = skillTarget(c, s)
        return <div key={i} className="skill">
          <button className="description" onClick={() => setEdit(s)}>
            <b>{s.name}</b>
            <small>{statNames[s.stat][1]} · {s.basic ? 'Базовый' : c.fourth ? 'Профессиональный' : 'Продвинутый'} · {c.fourth ? '+' + s.level : ranks[s.level]}</small>
          </button>
          <button className="quiet" disabled={target === null} aria-label={'Проверка · ' + s.name}
            onClick={() => roll({ name: s.name, target: target! })}>
            {target !== null ? <><Dices />{target}%</> : '—'}
          </button>
          <Edit what={'навык «' + s.name + '»'} onClick={() => setEdit(s)} />
        </div>
      })}
    </div>
    {!rows.length && <p className="hint">Навыков по этому фильтру нет.</p>}
    {edit && <Modal title={edit.name || 'Свой навык'} close={close}>
      <Form close={close} submit={commit}>
        <label>Название<input name="name" required maxLength={120} defaultValue={edit.name} /></label>
        <div className="fields">
          <label>Характеристика<select name="stat" defaultValue={edit.stat}>
            {(c.fourth ? fourthKeys : statKeys).map(key => <option value={key} key={key}>{statNames[key][1]}</option>)}
          </select></label>
          <label>Тип<select name="kind" defaultValue={edit.basic ? 'basic' : 'advanced'}>
            <option value="basic">Базовый</option><option value="advanced">{c.fourth ? 'Профессиональный' : 'Продвинутый'}</option>
          </select></label>
        </div>
        {c.fourth ? <NumberField name="level" label="Повышения навыка" value={index === -1 ? 1 : edit.level} /> : <label>Владение<select name="level" defaultValue={index === -1 ? 1 : edit.level}>
          {ranks.map((rank, i) => <option value={i} key={rank}>{rank}</option>)}
        </select></label>}
        {index !== -1 && <DropEntry name="из листа" remove={() => {
          save({ ...c, skills: c.skills.filter(s => s !== edit) })
          close()
        }} />}
      </Form>
    </Modal>}
  </Panel>
}

const sections = {
  talents: { title: 'Таланты и черты', single: 'талант', icon: Medal },
  items: { title: 'Инвентарь', single: 'предмет', icon: Backpack },
  spells: { title: 'Заклинания', single: 'заклинание', icon: Sparkles },
}
type List = keyof typeof sections

export function Entries({ c, save, list }: SheetProps & { list: List }) {
  const [choosing, choose] = useState(false)
  const [index, setIndex] = useState<number>()
  const existing = index !== undefined ? c[list][index] : undefined
  const selected = existing && 'quantity' in existing ? gear(existing) : existing
  const spell = list==='spells' && index!==undefined ? c.spells[index] : undefined
  const book=list==='spells'&&!!c.fourth
  const variants=spell&&c.fourth?magicVariants(spell.name):[]
  const threshold=spell?spellThreshold(spell,!!c.fourth):c.fourth?'Порог':'Число сотворения'
  const item = selected && 'quantity' in selected ? selected : undefined
  const { title, single, icon } = sections[list]
  const close = () => setIndex(undefined)
  function commit(data: FormData) {
    const name = field(data, 'name')
    if (!name) throw new Error('Введите название.')
    const entry = { name, notes: field(data, 'notes'),
      ...(c.fourth && list === 'talents' ? {
        rank: num(data, 'rank'), trait: field(data,'type') === 'trait',
        active: field(data,'type')==='trait'?undefined:existing?.name===name?c.talents[index!].active:c.fourth.autoTalents?false:undefined,
      } : {}) }
    const magicKey = spell && c.fourth && name===spell.name ? field(data,'magicKey') || magicInfo(spell)?.key : undefined
    if(list==='items'){
      const items=[...c.items]
      const updated={...entry,quantity:num(data,'quantity'),weight:num(data,'weight'),...gearFields(data)}
      if(c.fourth){
        if(updated.category==='ammo') updated.ammoId=item?.ammoId
        updated.capacity=num(data,'capacity')
        updated.fixedWeight=data.has('fixedWeight')
        updated.bagId=item?.bagId
        updated.packedIn=assignBag(items,field(data,'bag'))
        if(updated.packedIn){
          if(updated.capacity) throw new Error('Вложенные контейнеры не поддерживаются.')
          updated.equipped=false
        }
      }
      items[index!]=updated
      let next={...c,items}
      if(c.fourth&&updated.category==='ranged') next=withAmmo(next,index!,field(data,'ammo'))
      if(updated.category!=='ammo'||updated.broken||!updated.quantity) next=forgetAmmo(next,item?.ammoId)
      save(bagSpace(updated)?next:unpack(next,item?.bagId))
      return
    }
    const entries = [...c[list]]
    entries[index!] = list === 'spells' ? { ...entry, casting: threshold?num(data, 'casting'):spell?.casting??0,
        ...(book&&data.has('grimoire')?{grimoire:data.get('grimoire')==='yes',favorite:spell?.favorite}:{}),
        ...(magicKey?{magicKey}:{}) } : entry
    save(recalc({ ...c, [list]: entries }))
  }
  const add = () => setIndex(c[list].length)
  return <div className={list === 'items' ? 'inventory' : book?'magic-panels':''}>
    {choosing && <Modal title="Добавить из справочника" wide close={() => choose(false)}>
      <Reference c={c} save={save} kind={list} close={() => choose(false)} />
    </Modal>}
    {book&&<Spellbook c={c} save={save} edit={setIndex}/>}
    <Panel title={book?'Благословения, чудеса и руны':title} icon={icon} action={book?
      <button className="quiet" onClick={()=>choose(true)}><ScrollText/>Из справочника</button>:
      <button className="quiet" onClick={add}><Plus />Добавить</button>}>
      {c.fourth && !book && <button className="outline from-book" onClick={() => choose(true)}><ScrollText />Из справочника</button>}
      {list === 'spells' && !c.fourth && <p className="hint">Магия · {c.magic}</p>}
      {list==='items' ? <InventoryList c={c} save={save} edit={setIndex}/> :
        list==='talents' ? <TalentList c={c} save={save} edit={setIndex}/> : <MagicList c={c} edit={setIndex}/>}
      {!book&&!c[list].length && <div className="empty-list">
        <button className="outline" onClick={add}><Plus />Добавить {single}</button>
      </div>}
    </Panel>
    {list === 'items' && <Equipment c={c} save={save} />}
    {index !== undefined && <Modal title={(existing ? 'Изменить ' : 'Добавить ') + single} close={close}>
      <Form close={close} submit={commit}>
        <label>Название<input name="name" required maxLength={120} defaultValue={selected?.name}
          placeholder={list === 'talents' ? 'Выберите из списка или введите своё' : undefined}
          list={list === 'talents' ? 'talents' : undefined} /></label>
        <datalist id="talents">{(c.fourth ? talents4.map(t => t.name) : talents).map(t => <option key={t}>{t}</option>)}</datalist>
        {c.fourth && list === 'talents' && <div className="fields">
          <label>Тип<select name="type" defaultValue={c.talents[index]?.trait ? 'trait' : 'talent'}>
            <option value="talent">Талант</option><option value="trait">Черта</option>
          </select></label>
          <NumberField name="rank" label="Уровень" value={c.talents[index]?.rank ?? 1} />
        </div>}
        {list === 'items' && <div className="fields">
          <NumberField label="Количество" name="quantity" max={999999} value={item?.quantity ?? 1} />
          <NumberField label="Нагрузка за единицу" name="weight" max={999999} decimal value={item?.weight ?? 0} />
        </div>}
        {list === 'items' && <GearFields item={item} c={c} index={index}/>}
        {spell && variants.length>1&&<label>Источник описания<select name="magicKey" defaultValue={magicInfo(spell)?.key??''}>
          <option value="" disabled>Выберите версию</option>
          {variants.map(t=><option key={t.key} value={t.key}>{t.group} · {t.book}</option>)}
        </select></label>}
        {book&&(!spell||isSpell(spell))&&<label>Сотворение<select name="grimoire" defaultValue={spell?.grimoire?'yes':'no'}>
          <option value="no">Наизусть</option><option value="yes">Из гримуара (порог ×2)</option>
        </select></label>}
        {list === 'spells' && threshold && <NumberField name="casting" label={book&&(!spell||isSpell(spell))?'Базовый порог':threshold} value={c.spells[index]?.casting ?? 0} />}
        <label>{list==='items'?'Заметки':list==='talents'||(spell&&c.fourth&&magicInfo(spell))?'Личные заметки и дополнительные эффекты':'Описание и эффекты'}<textarea name="notes" maxLength={20000} defaultValue={selected?.notes} /></label>
        {existing && <DropEntry name={single} remove={() => {
          save(forgetAmmo(unpack(recalc({ ...c, [list]: c[list].filter((_, i) => i !== index) }),item?.bagId),item?.ammoId))
          close()
        }} />}
      </Form>
    </Modal>}
  </div>
}

const money = { gold: 'Золотые кроны', silver: 'Серебряные шиллинги', copper: 'Медные пенни' }
const coins = Object.keys(money) as (keyof typeof money)[]

const denominations = {gold:'Кроны',silver:'Шиллинги',copper:'Пенни'}
export function Wallet({c,save,close}: Pick<SheetProps,'c'|'save'> & {close:()=>void}) {
  const [coin,selectCoin]=useState<Coin>('gold')
  const [amount,setAmount]=useState('')
  const [last,setLast]=useState<{before:Balance;label:string}>()
  const [error,setError]=useState('')
  const add=transaction(c,coin,'add',Number(amount))
  const subtract=transaction(c,coin,'subtract',Number(amount))
  const up=transaction(c,coin,'exchange')
  const down=transaction(c,coin,'split')
  function enter(value:string){
    if(/^\d{0,6}$/.test(value)) setAmount(value.replace(/^0+(?=\d)/,''))
  }
  function commit(next:Character){
    try { save(next);setError('');return true }
    catch(e){setError(e instanceof Error?e.message:'Не удалось сохранить кошелёк.');return false}
  }
  function apply(change:ReturnType<typeof transaction>){
    if(!change||change.error) return
    if(commit({...c,...change.next})){
      setLast({before:{gold:c.gold,silver:c.silver,copper:c.copper},label:change.label})
      setAmount('')
    }
  }
  return <Modal title="Кошелёк" close={close}>
      <div className="wallet">
        <div className="wallet-coins" role="group" aria-label="Валюта">
          {coins.map(k=><button type="button" key={k} aria-pressed={coin===k} onClick={()=>{selectCoin(k);setAmount('')}}>
            {denominations[k]}
            <b>{c[k]}</b>
          </button>)}
        </div>
        <label>
          <span className="split">{money[coin]}<span>В наличии {c[coin]}</span></span>
          <input type="text" inputMode="numeric" aria-label={'Количество · '+money[coin]} placeholder="0"
            value={amount} onChange={e=>enter(e.target.value)} onFocus={e=>e.target.select()}/>
        </label>
        <div className="wallet-keys" role="group" aria-label="Цифровая клавиатура">
          {['1','2','3','4','5','6','7','8','9','C','0','⌫'].map(key=>
            <button type="button" key={key} aria-label={key==='C'?'Очистить сумму':key==='⌫'?'Удалить цифру':key}
              onClick={()=>enter(key==='C'?'':key==='⌫'?amount.slice(0,-1):amount+key)}>
              {key==='⌫'?<Delete/>:key}
            </button>)}
        </div>
        <div className="wallet-operation" role="group" aria-label="Операции с монетами">
          <button type="button" disabled={!add||!!add.error} onClick={()=>apply(add)}><Plus/>Добавить</button>
          <button type="button" disabled={!subtract||!!subtract.error} onClick={()=>apply(subtract)}><Minus/>Отнять</button>
          <button type="button" disabled={!up||!!up.error} onClick={()=>apply(up)}>
            Обменять<small>{up?.label??'Высший номинал'}</small>
          </button>
          <button type="button" disabled={!down||!!down.error} onClick={()=>apply(down)}>
            Разменять<small>{down?.label??'Низший номинал'}</small>
          </button>
        </div>
        {add?.error&&<span className="hint">Добавление превысит лимит в 999999 монет.</span>}
        {subtract?.error&&<span className="hint">Для списания этой суммы не хватает монет.</span>}
        {c.fourth&&<BagSelect key={c.coinBag??'none'} c={c} id={c.coinBag} label="Хранить монеты в контейнере" onBag={value=>{
          const items=[...c.items]
          commit({...c,items,coinBag:assignBag(items,value)})
        }}/>}
        {error&&<span className="error" role="alert">{error}</span>}
        <footer>
          <span role="status">{last?last.label:'Изменения сохраняются сразу'}</span>
          {last&&<button type="button" onClick={()=>{if(commit({...c,...last.before})) setLast(undefined)}}>Отменить</button>}
          <button type="button" onClick={close}>Готово</button>
        </footer>
      </div>
  </Modal>
}

function Equipment({ c, save }: Pick<SheetProps, 'c' | 'save'>) {
  const [editing, setEditing] = useState<'wallet'|'armour'>()
  const close = () => setEditing(undefined)
  const totals=protection(c)
  const parts = Object.keys(zones) as (keyof typeof zones)[]
  return <div className="stack">
    <Panel icon={Coins} title="Кошелёк" action={<Edit what="кошелёк" onClick={()=>setEditing('wallet')}/>}>
      <div className="purse">{coins.map(k => <div key={k}>{money[k]}<b>{c[k]}</b></div>)}</div>
    </Panel>
    <Panel icon={Shield} title="Очки брони" action={<Edit what="очки брони" onClick={()=>setEditing('armour')}/>}>
      <p className="hint">Включая бонус выносливости +{toughness(c)} и надетую броню.</p>
      <div className="protection">{parts.map(k => <div className="split row" key={k}>{zones[k]} <b>{totals[k]}</b></div>)}</div>
    </Panel>
    {editing==='wallet' && <Wallet c={c} save={save} close={close}/>}
    {editing==='armour' && <Modal title="Очки брони" close={close}>
      <Form close={close} submit={data => {
        const armour = { ...c.armour }
        for (const k of parts) armour[k] = num(data, k)
        save({...c,armour})
      }}>
        <h3>Дополнительная броня</h3><p className="hint">Бонус выносливости и надетая броня учитываются автоматически.</p>
        <div className="fields">{parts.map(k => <NumberField key={k} label={zones[k]} name={k} value={c.armour[k]} />)}</div>
      </Form>
    </Modal>}
  </div>
}

export function Notes({ c, save }: SheetProps) {
  const [editing, setEditing] = useState(false)
  const extra = { effects:'Состояния и эффекты', shortGoal:'Краткосрочная цель', longGoal:'Долгосрочная цель', party:'Группа' }
  const fields = c.fourth ? Object.keys(extra) as (keyof typeof extra)[] : []
  const labels = { notes: 'Заметки игрока', history: 'Предыстория', appearance: 'Внешность' }
  const keys = Object.keys(labels) as (keyof typeof labels)[]
  return <Panel title="Заметки" icon={NotebookPen} action={<Edit what="заметки" label onClick={() => setEditing(true)} />}>
    {keys.map(k => <article key={k}><h3>{labels[k]}</h3><p>{c[k] || '—'}</p></article>)}
    {fields.map(k => <article key={k}><h3>{extra[k]}</h3><p>{c.fourth![k] || '—'}</p></article>)}
    {editing && <Modal title="Заметки" wide close={() => setEditing(false)}>
      <Form close={() => setEditing(false)} submit={data => save({ ...c, notes: field(data, 'notes'), history: field(data, 'history'), appearance: field(data, 'appearance'),
        ...(c.fourth ? { fourth: { ...c.fourth, ...Object.fromEntries(fields.map(k => [k,field(data,k)])) } } : {}) })}>
        {fields.map(k => <label key={k}>{extra[k]}<textarea name={k} defaultValue={c.fourth![k]} maxLength={20000} /></label>)}
        {keys.map(k => <label key={k}>{labels[k]}<textarea name={k} defaultValue={c[k]} maxLength={20000} /></label>)}
      </Form>
    </Modal>}
  </Panel>
}
