import {checkBonuses,flipSource} from './talentEffects'
import { useEffect, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { Pencil, X, Dices, type LucideIcon } from 'lucide-react'
import { flippedSuccess,testResult4, ogrePortrait, type Character } from './model'

export type Check = { name: string; skill?:string; target: number }
export type SheetProps = {
  c: Character
  save: (c: Character) => void
  roll: (check?: Check) => void
}

export function Avatar({ index }: { index: number }) {
  if(index===ogrePortrait) return <span className="avatar ogre-avatar"/>
  return <span className="avatar" style={{ backgroundPosition: (index % 4) * 100 / 3 + '% ' + Math.floor(index / 4) * 100 + '%' }} />
}

export function Panel({ title, icon: Icon, action, children, className = '' }: {
  title: string; icon: LucideIcon; action?: ReactNode; children: ReactNode; className?: string
}) {
  return <section className={'panel ' + className}>
    <div className="panel-title"><Icon size={22} /><h2>{title}</h2><i className="line" />{action}</div>
    {children}
  </section>
}

export function Edit({ onClick, what, label = false }: { onClick: () => void; what: string; label?: boolean }) {
  return <button className={label ? 'quiet' : 'icon'} onClick={onClick} title={'Изменить ' + what} aria-label={'Изменить ' + what}>
    <Pencil size={16} />{label && 'Изменить'}
  </button>
}

export function Modal({ title, children, close, wide = false }: {
  title: string; close: () => void; children: ReactNode; wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current!
    node.showModal()
    return () => node.close()
  }, [])
  useEffect(()=>{ if(ref.current) ref.current.scrollTop=0 },[title])
  return <dialog ref={ref} aria-label={title} className={wide ? 'wide' : ''}
    onCancel={e=>{e.preventDefault();close()}} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-body">
      <div className="modal-head"><h2>{title}</h2><button className="icon" aria-label="Закрыть" onClick={close}><X /></button></div>
      {children}
    </div>
  </dialog>
}

export function Form({ children, close, submit, label = 'Сохранить', danger = false, disabled = false, next, back, cancel }: {
  disabled?: boolean; next?: boolean; back?: () => void; cancel?: () => void
  children: ReactNode; close: () => void; submit: (data: FormData) => void | Promise<void>; label?: string; danger?: boolean
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy || disabled) return
    setError('')
    setBusy(true)
    try {
      await submit(new FormData(e.currentTarget))
      if(next) setBusy(false)
      else close()
    } catch (e) {
      setError(e instanceof Error && e.name === 'Error' ? e.message : 'Не удалось сохранить изменения. Проверьте значения полей.')
      setBusy(false)
    }
  }
  return <form onSubmit={onSubmit}>
    {children}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="form-actions">
      <button type="button" className="outline" onClick={cancel ?? close} disabled={busy}>Отмена</button>
      {back && <button type="button" className="outline" disabled={busy} onClick={()=>{setError('');back()}}>Назад</button>}
      <button className={danger ? 'danger solid' : 'primary'} disabled={busy||disabled}>{busy ? 'Сохранение…' : label}</button>
    </div>
  </form>
}

export const field = (form: FormData, key: string) => String(form.get(key) ?? '').trim()
export const num = (form: FormData, key: string) => Number(form.get(key))

export function NumberField({ name, label, value, max = 999, decimal }: {
  name: string; label: string; value: number; max?: number; decimal?: boolean
}) {
  return <label>{label}<input type="number" name={name} defaultValue={value} step={decimal ? 'any' : 1}
    min="0" max={max} required inputMode={decimal ? 'decimal' : 'numeric'} onFocus={e => e.currentTarget.select()} /></label>
}

export function Roller({ c, check, close, fourth }: { c?:Character; fourth: boolean; check?: Check; close: () => void }) {
  const [die, setDie] = useState(100)
  const [modifier, setModifier] = useState(0)
  const bonuses=fourth&&check&&c?checkBonuses(c,check.skill||check.name):[]
  const [enabled,toggle]=useState<Record<number,boolean>>({})
  const bonus=bonuses.reduce((sum,b)=>sum+((enabled[b.index]??b.automatic)?b.rank:0),0)
  const [rolls, setRolls] = useState<{ value: number; die: number; target?: number;bonus:number }[]>([])
  const last = rolls[0]
  const outcome = last?.target === undefined ? undefined : fourth ? testResult4(last.target, last.value,last.bonus)
    : { pass: last.value <= last.target, levels: 0 }
  const source=fourth&&check&&c?flipSource(c,check.skill||check.name):undefined
  const flipped=source&&last?.target!==undefined?flippedSuccess(last.target,last.value):undefined
  function roll() {
    const value = Math.floor(Math.random() * die) + 1
    const target = check && check.target + modifier
    setRolls([{ value, die, target, bonus }, ...rolls.slice(0, 9)])
  }
  return <Modal title={check?.name ?? 'Бросок костей'} close={close}>
    {check ? <>
      <p>Проверка к100. Нужно выбросить <b>{check.target + modifier}</b> или меньше.</p>
      {fourth && <p className="hint">01–05 всегда успешны, 96–00 всегда провальны.</p>}
      <label>Модификатор проверки
        <select value={modifier} onChange={e => setModifier(+e.target.value)}>
          {(fourth ? [-30,-20,-10,0,10,20,30,40,50,60] : [-30,-20,-10,0,10,20,30]).map(m => <option key={m} value={m}>{m > 0 ? '+' : ''}{m || 'Без модификатора'}</option>)}
        </select>
      </label>
      {!!bonuses.length&&<div className="talent-bonuses">
        <b>Таланты · +{bonus} УУ при успехе</b>
        {bonuses.map(b=><label key={b.index}>
          <input type="checkbox" checked={enabled[b.index]??b.automatic}
            onChange={e=>toggle({...enabled,[b.index]:e.target.checked})}/>
          <span>{b.name} · +{b.rank} УУ<small>{b.condition}</small></span>
        </label>)}
      </div>}
    </> : <div className="options">
      {[100, 10, 6].map(d => <button key={d} aria-pressed={die === d} onClick={() => setDie(d)}>к{d}</button>)}
    </div>}
    <div className="die-result" aria-live="polite">
      {last ? <>
        <strong key={rolls.map(r => r.value).join('-')}>{last.value}</strong>
        {outcome ? <b className={outcome.pass ? 'success' : 'error'}>
          {outcome.pass ? 'Успех' : 'Провал'} · цель {last.target}
          {fourth && ' · УУ ' + (outcome.pass ? '+' : '−') + Math.abs(outcome.levels)}
          {outcome.pass&&last.bonus>0&&<small> (из них +{last.bonus} за таланты)</small>}
        </b> : 'к' + last.die}
      </> : <Dices size={70} strokeWidth={1} />}
    </div>
    {flipped&&<button className="outline full" onClick={()=>setRolls([{...last,value:flipped},...rolls.slice(0,9)])}>
      {source} · Перевернуть {last.value} → {flipped}
    </button>}
    <button className="primary full" onClick={roll}><Dices />Бросить к{die}</button>
    {rolls.length > 1 && <p className="history">Прошлые броски · {rolls.slice(1).map(r => r.value + ' (к' + r.die + ')').join(', ')}</p>}
  </Modal>
}
