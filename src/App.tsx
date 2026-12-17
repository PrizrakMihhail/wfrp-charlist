import { useTabSwipe } from './tabSwipe'
import { ClassicSheet } from './ClassicSheet'
import { Personal, PlayerSheet } from './Player'
import { Development } from './Development'
import {Settings,type SheetView} from './Settings'
import {PlannerPage} from './PlannerPage'
import {ContentContext,contentKey,readContent} from './content'
import { Settings as SettingsIcon, TrendingUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Backpack, BookOpen, Library, Check, ChevronDown, CircleAlert, CloudCheck, CloudUpload,
  Dices, Download, Ellipsis, FileUp, LoaderCircle, LogOut, MapPin, Medal, NotebookPen,
  Moon, Sun, Pencil, Plus, Printer, RefreshCw, ScrollText, Sparkles, Trash2, UserRound, UsersRound, X } from 'lucide-react'
import { type Character, exportJSON, importJSON, MAX_FILE_BYTES } from './model'
import { signIn, signOut } from './cloud'
import { download } from './library'
import { locals } from './storage'
import { useLibrary, errorMessage } from './useLibrary'
import { Avatar, Edit, Form, Modal, Roller, type Check as CheckRoll } from './ui'
import { Identity } from './Editors'
import { Entries, Notes, Skills } from './Details'
import { Handbook } from './Reference'
import { Overview } from './Overview'

const tabs = [
  ['overview', 'Обзор', BookOpen], ['personal','Профиль',UserRound], ['skills', 'Навыки', ScrollText],
  ['talents', 'Таланты', Medal], ['items', 'Инвентарь', Backpack],
  ['spells', 'Магия', Sparkles], ['development', 'Прокачка', TrendingUp], ['notes', 'Заметки', NotebookPen], ['reference', 'Справочник', Library],
] as const
type Tab = typeof tabs[number][0]
type Dialog = 'roster' | 'copy' | 'new' | 'edit' | 'delete' | 'roll' | 'account'
const subtitle = (c: Character) => [c.race, c.career].filter(Boolean).join(' · ')
const saveFile = (c: Character) => download(c, exportJSON(c))

function Google() {
  return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M22.6 12.2c0-.8-.1-1.6-.2-2.2H12v4.3h6a5.2 5.2 0 0 1-2.2 3.3v2.8h3.6a11 11 0 0 0 3.2-8.2" fill="#4285f4"/>
    <path d="M12 23a10.5 10.5 0 0 0 7.4-2.6l-3.6-2.8A6.6 6.6 0 0 1 5.7 14H2v2.9A11 11 0 0 0 12 23" fill="#34a853"/>
    <path d="M5.7 14a7 7 0 0 1 0-4V7.1H2a11 11 0 0 0 0 9.8z" fill="#fbbc05"/>
    <path d="M12 5.3c1.7 0 3.1.6 4.3 1.7l3.2-3.1A10.7 10.7 0 0 0 12 1 11 11 0 0 0 2 7.1L5.7 10A6.6 6.6 0 0 1 12 5.3" fill="#ea4335"/>
  </svg>
}

function ageText(value: string) {
  if (!/^\d+$/.test(value)) return value
  const n = Number(value)
  const ending = new Intl.PluralRules('ru').select(n)
  return value + ' ' + (ending === 'one' ? 'год' : ending === 'few' ? 'года' : 'лет')
}

const sheetViewKey='wfrp4.sheetView'


function ThemeSwitch(){
  const [light,setLight]=useState(document.documentElement.dataset.theme==='light')
  const label=light?'Включить тёмную тему':'Включить светлую тему'
  function toggle(){
    const theme=light?'dark':'light'
    document.documentElement.dataset.theme=theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',light?'#131313':'#f6edd8')
    setLight(!light)
    try { localStorage.setItem('wfrp.theme',theme) } catch { /* Session only */ }
  }
  return <button className="theme-switch outline" title={label} aria-label={label} onClick={toggle}>
    {light?<Moon/>:<Sun/>}
  </button>
}

export function App() {
  const lib = useLibrary()
  const { current: c, owner, account, pending, busy, edition } = lib
  useEffect(() => { document.title = 'WFRP ' + edition + 'e · Лист персонажа' }, [edition])
  const [page,setPage] = useState(location.hash)
  const [content,setContent]=useState(readContent)
  useEffect(()=>{
    function route(){
      setPage(location.hash)
      show(undefined)
      window.scrollTo(0,0)
    }
    window.addEventListener('hashchange',route)
    return ()=>window.removeEventListener('hashchange',route)
  },[])
  function leaveSheet(){
    if(!['#sheet','#settings','#planner'].includes(location.hash)) return
    history.replaceState(history.state,'',location.pathname+location.search)
    setPage('')
    window.scrollTo(0,0)
  }
  const [dialog, show] = useState<Dialog>()
  const [check, setCheck] = useState<CheckRoll>()
  const [tab, setTab] = useState<Tab>('overview')
  const [toast, setToast] = useState('')
  const [localSheets, setLocal] = useState<Character[]>([])
  const [sheetView,setSheetView]=useState<SheetView>(()=>{
    try { return localStorage.getItem(sheetViewKey)==='main'?'main':'classic' }
    catch { return 'classic' }
  })
  function chooseSheetView(view:SheetView){
    setSheetView(view)
    try { localStorage.setItem(sheetViewKey,view) }
    catch { setToast('Вид листа изменён только до перезагрузки страницы.') }
  }
  const [menu, setMenu] = useState(false)
  const actions = useRef<HTMLDivElement>(null)
  const hero = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const close = () => show(undefined)
  function navigate(id: Tab) {
    leaveSheet()
    const bottom = hero.current?.getBoundingClientRect().bottom
    if (bottom && bottom < 0) window.scrollBy(0, bottom)
    setTab(id)
  }
  const visibleTabs=tabs.filter(([id])=>edition===4||id!=='reference')
  const swipe=useTabSwipe(step=>{
    if(!c||menu||dialog||page==='#sheet'||page==='#settings'||page==='#planner') return
    const index=visibleTabs.findIndex(([id])=>id===tab)
    const next=visibleTabs[index+step]
    if(index>=0&&next) navigate(next[0])
  })
  function roll(check?: CheckRoll) { setCheck(check); show('roll') }
  function open(id: string) {
    lib.select(id)
    navigate('overview')
    close()
  }
  function add(sheet: Character) {
    lib.save(sheet)
    navigate('overview')
    close()
  }
  function copy(sheet: Character) {
    add(importJSON(exportJSON(sheet)))
    setToast('В кабинете создана отдельная копия.')
  }
  async function attempt(action: () => void | Promise<void>) {
    try { await action() }
    catch (e) { close(); setToast(errorMessage(e)) }
  }
  async function readFile(input: File) {
    if (input.size > MAX_FILE_BYTES) throw new Error('Файл больше 1 МиБ.')
    const imported = importJSON(await input.text())
    add(imported)
    setToast('Персонаж импортирован как новый лист.')
  }
  useEffect(() => {
    if (!menu) return
    const outside = (e: PointerEvent) => { if (!actions.current?.contains(e.target as Node)) setMenu(false) }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [menu])
  useEffect(() => {
    if (busy) { close(); setMenu(false); setTab('overview') }
  }, [busy])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 6500)
    return () => clearTimeout(timer)
  }, [toast])

  const create = <button className="primary" onClick={() => show('new')}><Plus />Новый персонаж</button>
  const upload = <button className="outline" onClick={() => file.current?.click()}><FileUp />Импорт JSON</button>
  const copyLocal = owner && <button className="quiet" onClick={() => attempt(() => {
    setLocal(locals(edition))
    show('copy')
  })}><CloudUpload />Скопировать из браузера</button>
  const failed = pending.filter(p => p.error)
  const saving = pending.some(p => !p.error)
  const props = { c, roll, save: (sheet: Character) => lib.save(sheet) }
  const status = failed.length ? 'Ошибка сохранения' : pending.length ? 'Сохранение…' : owner ? 'В облаке' : 'Сохранено локально'

  return <ContentContext.Provider value={content}><div className={'edition-' + edition}>
    <input type="file" hidden ref={file} accept=".json,application/json" onChange={e => {
      const first = e.target.files?.[0]
      e.target.value = ''
      if (first) void attempt(() => readFile(first))
    }} />
    <header>
      <div className="container header-content">
        <div className="brand" aria-label="Warhammer Fantasy Roleplay">
          <img src="./crest.svg" alt="" /><div>Warhammer<span>Fantasy Roleplay</span></div>
        </div>
        <span className="separator" />
        <button className="roster-link" aria-label="Мои персонажи" onClick={() => show('roster')} disabled={busy}>
          <UsersRound /><span>Мои персонажи</span><ChevronDown size={15} />
        </button>
        {!busy && <div className="status" role="status">
          {pending.length ? failed.length ? <CircleAlert /> : <LoaderCircle className="spin" /> : <CloudCheck />}
          {status}
        </div>}
        <ThemeSwitch/>
        {account ? <button className="outline login" aria-label="Личный кабинет" onClick={() => show('account')} title={account.email}>
          <UserRound /><span>{account.name || 'Кабинет'}</span><ChevronDown size={14} />
        </button> :
          <button className="outline login" disabled={busy} onClick={() => attempt(signIn)} aria-label="Войти через Google">
            <Google /><span>Войти через Google</span>
          </button>}
      </div>
    </header>
    {busy ? <div className="centered"><LoaderCircle className="spin" />Загрузка персонажей…</div> :
      <main {...swipe}>
        {lib.warning && <div role="alert" className="notice">{lib.warning}
          {account && <button className="quiet" onClick={lib.reload} disabled={saving}><RefreshCw />Повторить</button>}</div>}
        {failed.map(({ sheet, error }) => <div key={sheet.id} role="alert" className="notice">
          {sheet.name} · {error}
          <button className="quiet" onClick={() => lib.retry(sheet)}>Повторить</button>
          <button className="quiet" onClick={lib.reload} disabled={saving}>Обновить и оставить черновик</button>
          <button className="quiet" onClick={() => saveFile(sheet)}>Скачать JSON</button>
        </div>)}
        {lib.drafts.map((d, index) => <div className="notice" key={index}>
          Несохранённая версия «{d.name}» от {new Date(d.updatedAt).toLocaleString('ru-RU')}
          <button className="quiet" onClick={() => attempt(() => { copy(d); lib.dismissDraft(d) })}>Сохранить копию</button>
          <button className="quiet" onClick={() => saveFile(d)}>Скачать JSON</button>
          <button className="quiet" onClick={() => lib.dismissDraft(d)}>Убрать черновик</button>
        </div>)}
        {!c ? <div className="empty">
          <img src="./crest.svg" width="100" alt="" />
          <h1>Мои персонажи · {edition}e</h1>
          <div className="button-row">{create}{upload}</div>{copyLocal}
        </div> : page==='#planner' && c.fourth ?
          <PlannerPage key={c.id} {...props} owner={owner} close={leaveSheet} done={()=>{
            navigate('development')
            setToast('План применён. Покупки добавлены в журнал опыта.')
          }}/> : page==='#settings' && c.fourth ?
          <Settings key={c.id} {...props} close={leaveSheet} view={sheetView} apply={(view,options)=>{
            chooseSheetView(view)
            setContent(options)
            try {localStorage.setItem(contentKey,JSON.stringify(options))}
            catch {setToast('Фильтры изменены только до перезагрузки страницы.')}
          }}/> : page==='#sheet' && c.fourth ? <div className="container sheet-page">
          <div className="sheet-tools">
            <button className="outline" onClick={leaveSheet}>← К персонажу</button>
            {sheetView==='classic'&&<button className="quiet" onClick={()=>window.print()}><Printer/>Печать / PDF</button>}
            <button className="primary" onClick={()=>roll()}><Dices/>Бросить кости</button>
          </div>
          {sheetView==='classic' ? <ClassicSheet key={c.id} {...props}/> : <PlayerSheet key={c.id} {...props}/>}
        </div> : <>
          <div className="hero" ref={hero}>
            <div className="container hero-content">
              <button className="portrait" onClick={() => show('edit')} aria-label="Выбрать портрет">
                <Avatar index={c.portrait} /><i /><i /><i /><i />
              </button>
              <div className="identity">
                <div className="name"><h1>{c.name}</h1><Edit what="профиль" onClick={() => show('edit')} /></div>
                <div className="subtitle">{c.race}{c.race && c.career && <i className="diamond" />}{c.career}</div>
                <div className="meta">
                  {c.age && <span><UserRound />{ageText(c.age)}</span>}
                  {c.origin && <span><MapPin />{c.origin}</span>}
                </div>
              </div>
              <div className="hero-actions" ref={actions}>
                {c.fourth && <button className="outline open-sheet" onClick={()=>{location.hash='sheet'}}><BookOpen/>Лист</button>}
                <button className="primary" onClick={() => roll()}><Dices size={21} />Бросить кости</button>
                <button className="outline more" aria-label="Действия с персонажем" aria-expanded={menu} onClick={() => setMenu(!menu)}><Ellipsis /></button>
                {menu && <div className="popup" onClick={() => setMenu(false)}>
                  <button onClick={() => show('edit')}><Pencil />Изменить профиль</button>
                  <button onClick={() => show('new')}><Plus />Новый персонаж</button>
                  <button onClick={() => saveFile(c)}><Download />Экспорт JSON</button>
                  <button onClick={() => file.current?.click()}><FileUp />Импорт JSON</button>
                  {c.fourth&&<button onClick={()=>{location.hash='planner'}}><TrendingUp/>Планировщик прокачки</button>}
                  {c.fourth&&<button onClick={()=>{location.hash='settings'}}><SettingsIcon/>Настройки</button>}
                  <button className="danger" disabled={pending.some(p => p.sheet.id === c.id)} onClick={() => show('delete')}><Trash2 />Удалить персонажа</button>
                </div>}
              </div>
            </div>
          </div>
          <nav aria-label="Лист персонажа"><div className="container tabs">
            {visibleTabs.map(([id, title, Icon]) => <button key={id} onClick={() => navigate(id)} aria-current={tab === id ? 'page' : undefined}>
              <Icon />{id === 'development' && edition === 2 ? 'Опыт' : title}
            </button>)}
          </div></nav>
          <div className="container content" key={c.id + tab}>
            {tab === 'overview' ? <Overview {...props} navigate={navigate} changeCounter={sheet => { void attempt(() => lib.save(sheet)) }} /> :
              tab === 'personal' ? <Personal {...props}/> : tab === 'development' ? <Development {...props}/> : tab === 'reference' ? <Handbook {...props} /> : tab === 'skills' ? <Skills {...props} /> : tab === 'notes' ? <Notes {...props} /> : <Entries {...props} list={tab} />}
          </div>
        </>}
      </main>}
    {toast && <div className="toast" role="alert">{toast}<button className="icon" aria-label="Закрыть" onClick={() => setToast('')}><X /></button></div>}
    {(dialog === 'roster' || dialog === 'copy') && <Modal title={dialog === 'copy' ? 'Из браузера в кабинет' : 'Мои персонажи'} close={close} wide>
      {dialog === 'roster' &&
        <div className="edition-picker" role="group" aria-label="Редакция">
          {([2,4] as const).map(ed => <button key={ed} disabled={busy} aria-pressed={edition === ed}
            aria-label={ed + '-я редакция'} title={ed + '-я редакция'} onClick={() => {
              if (ed !== edition) void attempt(() => {
                lib.switchEdition(ed)
                navigate('overview')
              })
            }}>{ed}-я редакция</button>)}
        </div>}
      <p className="hint">{dialog === 'copy' ? 'Выберите персонажа. В кабинете появится копия, локальный лист останется в браузере.' :
        owner ? account?.email : 'Персонажи хранятся в этом браузере. Войдите через Google для сохранения в кабинете.'}</p>
      {(dialog === 'copy' ? localSheets : lib.sheets).map(sheet =>
        <div className="roster-row" key={sheet.id}>
          <button className="roster-item" onClick={() => dialog === 'copy' ? attempt(() => copy(sheet)) : open(sheet.id)}>
            <Avatar index={sheet.portrait} /><span><b>{sheet.name}</b><small>{subtitle(sheet)}</small></span>
            {dialog === 'copy' ? <CloudUpload /> : c?.id === sheet.id && <Check />}
          </button>
          <button className="icon" aria-label={'Экспорт JSON · ' + sheet.name} title="Экспорт JSON" onClick={() => saveFile(sheet)}><Download /></button>
        </div>)}
      {dialog === 'roster' && !lib.sheets.length && <p>В этой редакции пока нет персонажей.</p>}
      {dialog === 'copy' && !localSheets.length && <p>Локальных персонажей нет.</p>}
      {dialog === 'roster' && <>
        <div className="button-row">{create}{upload}</div>
        {owner && <div className="split">{copyLocal}<button className="quiet" onClick={lib.reload} disabled={saving}><RefreshCw />Обновить</button></div>}
      </>}
    </Modal>}
    {dialog === 'new' && <Identity edition={edition} save={add} close={close} />}
    {dialog === 'edit' && c && <Identity edition={edition} {...props} close={close} />}
    {dialog === 'roll' && <Roller c={c} fourth={edition === 4} check={check} close={close} />}
    {dialog === 'delete' && c && <Modal title="Удалить персонажа?" close={close}>
      <Form danger label="Удалить" close={close} submit={() => lib.remove(c)}>
        <p>Лист «{c.name}» будет удалён из {owner ? 'кабинета' : 'этого браузера'}. Это действие нельзя отменить.</p>
        <button type="button" className="quiet" onClick={() => saveFile(c)}><Download />Сначала скачать JSON</button>
      </Form>
    </Modal>}
    {dialog === 'account' && account && <Modal title="Личный кабинет" close={close}>
      <p>{account.name}<br/>{account.email}</p>
      <p className="hint">{pending.length ? status : owner ? 'Персонажи сохраняются в облаке.' : 'Сейчас открыты локальные листы.'}</p>
      <div className="split">{copyLocal}
        <button className="outline" onClick={() => attempt(signOut)}><LogOut />Выйти</button>
      </div>
    </Modal>}
  </div></ContentContext.Provider>
}
