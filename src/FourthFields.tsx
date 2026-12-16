import {allowed,useContent} from './content'
import { useState } from 'react'
import { Dices } from 'lucide-react'
import { careerInfo, careerRoll } from './fourth'
import type { Character } from './model'
import levels from './data/4e/levels.json'
import careers from './data/4e/careers.json'
import reference from './data/4e/reference.json'
import { field, num } from './ui'

export function CareerFields({ c, creating }: { c: Character; creating: boolean }) {
  const content=useContent()
  const { career } = careerInfo(c.fourth!.levelId)
  const [id, setId] = useState(career?.id ?? 0)
  const [roll, setRoll] = useState<{ race: string; message: string; turn: number }>()
  function randomCareer() {
    const value = Math.floor(Math.random() * 100) + 1
    const options = careerRoll(c.race, value).filter(job=>allowed(job,content))
    if (options.length === 1) setId(options[0].id)
    const result = options.length === 1 ? options[0].name
      : options.length ? 'Выберите вручную — ' + options.map(o => o.name).join(' или ')
      : 'Пропуск в таблице. Повторите бросок или выберите карьеру.'
    setRoll({ race: c.race, message: 'к100 · ' + value + ' · ' + result, turn: (roll?.turn ?? 0) + 1 })
  }
  const available = levels.filter(l => l.career === id).sort((a,b) => a.tier - b.tier)
  const selected = available.find(l => l.id === c.fourth?.levelId) ?? available[0]
  return <>
    <label>Карьера<select value={id} onChange={e => { setId(+e.target.value); setRoll(undefined) }}>
      <option value="0">Своя или без карьеры</option>
      {careers.filter(job=>job.id===career?.id||allowed(job,content)).map(job => <option value={job.id} key={job.id}>{job.name} · {job.group}</option>)}
    </select></label>
    {creating && <div className="career-roll">
      <button type="button" className="quiet" onClick={randomCareer}><Dices />Случайная карьера</button>
      <span role="status">{roll?.race === c.race ? roll.message : 'По таблице выбранного народа'}</span>
    </div>}
    {selected ? <label>Ступень и сословие<select name="levelId" key={id + '-' + roll?.turn} defaultValue={selected.id}>
      {available.map(l => <option key={l.id} value={l.id}>{l.tier}. {l.name} · {l.status}</option>)}
    </select></label> : <label>Название карьеры<input maxLength={120} name="career" defaultValue={career ? '' : c.career} /></label>}
    {(['motivation','star-sign'] as const).map(key => <label key={key}>{key === 'motivation' ? 'Мотивация' : 'Звёздный знак'}
      <input name={key} list={key} maxLength={120} defaultValue={key === 'motivation' ? c.fourth?.motivation : c.fourth?.sign} />
      <datalist id={key}>{reference.filter(t => t.source === key).map(t => <option key={t.id}>{t.name}</option>)}</datalist>
    </label>)}
  </>
}

export function careerValues(form: FormData, c: Character) {
  const levelId = num(form, 'levelId')
  return {
    career: careerInfo(levelId).career?.name ?? field(form, 'career'),
    fourth: { ...c.fourth!, levelId, motivation: field(form, 'motivation'), sign: field(form, 'star-sign') },
  }
}
