import {ContentContext,preferencesFor} from './content'
import { StartingChoices } from './StartingChoices'
import {StartingCareer} from './StartingCareer'
import { useState } from 'react'
import { Dices } from 'lucide-react'
import { createCharacter, createFourth, fourthKeys, ogrePortrait, profileOf, recalc, health, resourceLimits, statKeys, type Character, type Edition } from './model'
import { labels2, names4 } from './fourth'
import { CareerFields, careerValues, ChoiceField } from './FourthFields'
import peoples from './data/4e/peoples.json'
import races from './data/races.json'
import careers from './data/careers.json'
import { Avatar, Form, Modal, NumberField, field, num } from './ui'

type EditorProps = { c: Character; save: (c: Character) => void; close: () => void }

const raceGroups = [...new Set(peoples.map(p=>p.profile))]

type RaceProfile=NonNullable<ReturnType<typeof profileOf>>
export function startingResources(p:RaceProfile,fate:number,resilience:number){
  if(![fate,resilience].every(n=>Number.isInteger(n)&&n>=0)||fate+resilience!==p.extra)
    throw new Error('Распределите ровно '+p.extra+' доп. п. между Судьбой и Упорством.')
  return {fate:p.fate+fate,resilience:p.resilience+resilience}
}

function ResourceAllocation({p,initial}:{p:RaceProfile;initial:number}){
  const [points,setPoints]=useState({fate:String(initial),resilience:String(p.extra-initial)})
  function allocation(key:'fate'|'resilience',title:string){
    const other=key==='fate'?'resilience':'fate'
    return <label>{title}
      <span className="resource-sum">{p[key]} +
        <input type="number" name={key} aria-label={title+' · дополнительные очки'} min={0} max={p.extra}
          inputMode="numeric" required value={points[key]} onFocus={e=>e.currentTarget.select()}
          onChange={e=>{
            const value=e.target.value
            if(!value) setPoints({...points,[key]:''})
            else if(Number.isInteger(+value)&&+value>=0&&+value<=p.extra)
              setPoints({...points,[key]:String(+value),[other]:String(p.extra-Number(value))})
          }}/>
        = <b>{points[key]===''?'—':p[key]+Number(points[key])}</b>
      </span>
    </label>
  }
  return <>
    <p className="hint">Дополнительных очков — {p.extra}. Введите прибавку к одному показателю, остаток перейдёт во второй.</p>
    {allocation('resilience','Упорство')}
    {allocation('fate','Судьба')}
  </>
}

export function RaceFields({race,secondEdition=false,manual,change}:{race:string;editing?:boolean;manual?:boolean;secondEdition?:boolean;change:(race:string)=>void}){
  const group=manual?undefined:secondEdition?races.find(r=>r.name===race)?.name:peoples.find(p=>p.name===race)?.profile
  const variants=peoples.filter(p=>p.profile===group)
  const [custom,setCustom]=useState(group?'':race)
  return <>
    <label className={!secondEdition&&variants.length===1?'single-race':undefined}>Раса
      <select value={group??''} onChange={e=>{
        const first=peoples.find(p=>p.profile===e.target.value)
        change(secondEdition?e.target.value:first?.name??'')
      }}>
        {(secondEdition?races.map(r=>r.name):raceGroups).map(name=><option key={name}>{name}</option>)}
        <option value="">Пользовательская раса</option>
      </select>
    </label>
    {!group?<label>Название расы<input name="race" required placeholder="Введите название расы" maxLength={120} value={custom}
      onChange={e=>setCustom(e.target.value)}/></label>
      :secondEdition||variants.length===1?<input type="hidden" name="race" value={race}/>
      :<label>Подраса<select name="race" value={race} onChange={e=>change(e.target.value)}>
        {variants.map(p=><option key={p.id} value={p.name}>
          {p.name===group?'Без подрасы':p.name.slice(group.length+2,-1).trim()}
        </option>)}
      </select></label>}
  </>
}

export function Identity({ c, save, close, edition = 2 }: Omit<EditorProps, 'c'> & { c?: Character; edition?: Edition }) {
  const four = edition === 4
  const wizard = four && !c
  const [preferences,setPreferences]=useState(()=>preferencesFor(c))
  const [draft,setDraft]=useState<Character>()
  const [step,setStep]=useState(1)
  const [start,setStart]=useState<{sheet:Character;missing:string[]}>()
  const [confirming,confirm]=useState(false)
  const cancel=()=>confirm(true)
  const species = four ? peoples : races
  const generate = four ? createFourth : createCharacter
  const statNames = four ? names4 : labels2
  const keys = four ? fourthKeys : statKeys
  const [portrait, setPortrait] = useState(c?.portrait ?? 0)
  const [profile, setProfile] = useState(() => c ?? generate('Новый персонаж', species[0].name, ''))
  const manual=!!profile.customRace||!species.some(r=>r.name===profile.race)
  const standard=four&&!manual?profileOf(profile.race):undefined
  function changeRace(race:string){
    if(!race){
      setProfile({...profile,race:'',customRace:true})
      return
    }
    const group=profileOf(race)
    if(!four&&!c) setPortrait(races.findIndex(r=>r.name===race)*2+portrait%2)
    if(four&&(manual||group!==profileOf(profile.race))){
      if(race==='Огры') setPortrait(ogrePortrait)
      else if(group&&(!c||portrait===ogrePortrait)) setPortrait([0,2,6,4,4,6][group.id-1]+portrait%2)
    }
    if(c||(!manual&&four&&group===profileOf(profile.race))) setProfile({...profile,race,customRace:undefined})
    else reroll(race)
  }
  function reroll(race: string) {
    setProfile(generate('Новый персонаж', race, ''))
  }
  function submit(form: FormData) {
    const name = field(form, 'name')
    if (!name) throw new Error('Укажите имя персонажа.')
    const updated = { ...profile, stats: { ...profile.stats }, name, portrait, race: field(form, 'race'), customRace:manual||undefined, career: field(form, 'career'),
      age: field(form, 'age'), gender: field(form, 'gender'), origin: field(form, 'origin') }
    if(!updated.race) throw new Error('Укажите название расы.')
    if (four) Object.assign(updated, careerValues(form, profile))
    if (!c) {
      for (const key of keys) updated.stats[key] = { base: num(form, key), advances: 0 }
      const inputs={fate:num(form,'fate'),resilience:num(form,'resilience')}
      const totals=standard?startingResources(standard,inputs.fate,inputs.resilience):inputs
      if (updated.fourth) updated.fourth.resolve = updated.fourth.resilience = totals.resilience
      else updated.maxWounds = updated.wounds = num(form, 'maxWounds')
      updated.fate = updated.fortune = totals.fate
      updated.movement = num(form, 'movement')
    }
    if(wizard){
      updated.fourth={...updated.fourth!,preferences}
      setDraft(updated)
      setStep(2)
    } else save(recalc(updated, !c))
  }
  const title=['Новый персонаж','Начальные улучшения','Навыки и талант карьеры'][step-1]
  return <ContentContext.Provider value={preferences}><Modal title={c ? 'Профиль персонажа' : wizard ? title+' · '+step+' из 3' : 'Новый персонаж'} close={step>1?cancel:close} wide>
    <div className="identity-form" hidden={step!==1}>
    <Form close={close} next={wizard} submit={submit} label={c ? 'Сохранить' : wizard?'Далее':'Создать персонажа'}>
      <div className="portraits">
        {Array.from({ length: four?ogrePortrait+1:8 }, (_, i) =>
          <button key={i} type="button" aria-pressed={i === portrait} aria-label={i===ogrePortrait?'Портрет огра':'Портрет ' + (i + 1)}
            onClick={() => setPortrait(i)}><Avatar index={i} /></button>)}
      </div>
      <label>Имя персонажа<input name="name" required maxLength={120} defaultValue={c?.name} placeholder="Имя и фамилия" /></label>
      {wizard&&<details>
        <summary>Настройки справочников</summary>
        <label><input type="checkbox" checked={preferences.legacy} onChange={e=>setPreferences({...preferences,legacy:e.target.checked})}/>Устаревший контент</label>
        <label><input type="checkbox" checked={preferences.homebrew} onChange={e=>setPreferences({...preferences,homebrew:e.target.checked})}/>Домашние правила</label>
      </details>}
      <div className="fields">
        <RaceFields race={profile.race} manual={manual} secondEdition={!four} change={changeRace}/>
        {four ? <CareerFields c={profile} creating={!c} /> :
          <ChoiceField name="career" title="Карьера" options={careers} value={c?.career} empty="Без карьеры"/>}
        <label>Возраст<input name="age" maxLength={120} defaultValue={c?.age} placeholder="В годах" /></label>
        <ChoiceField title="Пол" name="gender" options={['Мужской','Женский']} empty="Не указан" value={c?.gender}/>
        <label>Родина<input name="origin" maxLength={120} defaultValue={c?.origin} placeholder="Город, провинция" /></label>
      </div>
      {c ? <p className="hint">Изменения профиля сохранят текущие характеристики и навыки.</p> : <>
        <div className="split"><h3>Начальные значения</h3>
          {!manual&&<button type="button" className="quiet" onClick={() => reroll(profile.race)}><Dices />Перебросить</button>}
        </div>
        <div key={profile.id}>
          <div className={four ? 'fields ten' : 'fields eight'}>{keys.map(key =>
            <NumberField key={key} name={key} label={statNames[key][0]} value={profile.stats[key]!.base} />)}</div>
          <div className={standard?'fields three resource-allocation':'fields three'}>
            {standard?<ResourceAllocation p={standard} initial={profile.fate-standard.fate}/>:<>
            {profile.fourth ? <NumberField name="resilience" label="Упорство" value={profile.fourth.resilience} />
              : <NumberField name="maxWounds" label="Раны" value={profile.maxWounds} />}
            <NumberField name="fate" label="Судьба" value={profile.fate} />
            </>}
            <NumberField name="movement" label="Движение" value={profile.movement} />
          </div>
        </div>
        {manual?<p className="hint">Значения перенесены из предыдущего выбора. Укажите характеристики и ресурсы своей расы по договорённости с ведущим.{four&&' Здоровье рассчитывается для обычного размера.'}</p>:four ? <p className="hint">Здоровье рассчитается при создании. На следующем шаге выберите навыки, таланты и улучшения характеристик.</p> : <p className="hint">Значения сгенерированы для выбранной расы. Их можно заменить своими. Навыки, таланты и первое повышение добавьте в листе.</p>}
      </>}
    </Form>
    </div>
    {draft && <div hidden={step!==2}><StartingChoices key={draft.customRace?'custom':draft.race} c={draft}
      next={(sheet,missing)=>{setStart({sheet,missing});setStep(3)}} close={close} cancel={cancel} back={()=>setStep(1)}/></div>}
    {start&&<div hidden={step!==3}><StartingCareer key={start.sheet.fourth!.levelId} {...start} save={save}
      close={close} cancel={cancel} back={()=>setStep(2)}/></div>}
  </Modal>
  {confirming && <Modal title="Отменить создание персонажа?" close={()=>confirm(false)}>
    <p>Все введённые данные и выбранные улучшения будут потеряны.</p>
    <div className="form-actions"><button className="outline" onClick={()=>confirm(false)}>Продолжить создание</button>
      <button className="danger solid" onClick={close}>Отменить создание</button></div>
  </Modal>}</ContentContext.Provider>
}

export function Characteristics({ c, save, close }: EditorProps) {
  const statNames = c.fourth ? names4 : labels2
  const keys = c.fourth ? fourthKeys : statKeys
  function submit(form: FormData) {
    const stats = { ...c.stats }
    for (const key of keys) stats[key] = { base: num(form, key), advances: num(form, '+' + key) }
    if (c.fourth) return save(recalc({ ...c, stats, movement: num(form, 'movement') }))
    save({ ...c, stats, attacks: num(form, 'attacks'), movement: num(form, 'movement'), magic: num(form, 'magic') })
  }
  return <Modal title="Характеристики" close={close} wide>
    <Form close={close} submit={submit}>
      <div className="stat-edit">
        <div><span>Характеристика</span><span>Начало</span><span>Прирост</span></div>
        {keys.map(key => <div key={key}>
          <span>{statNames[key][1]}</span>
          {(['base', 'advances'] as const).map(prop => <input key={prop} type="number" min="0" max="999" required inputMode="numeric"
            name={prop === 'base' ? key : '+' + key} defaultValue={c.stats[key]![prop]}
            aria-label={statNames[key][1] + (prop === 'base' ? ', начало' : ', прирост')} onFocus={e => e.currentTarget.select()} />)}
        </div>)}
      </div>
      {c.fourth?.autoTalents&&<p className="hint">Начальные значения и движение указывайте без бонусов активных талантов. Лист прибавляет их автоматически.</p>}
      <p className="hint">Введите суммарный прирост в пунктах. Опыт учитывается отдельно.</p>
      <div className="fields three">
        {!c.fourth && <NumberField name="attacks" label="Атаки" value={c.attacks} />}
        <NumberField name="movement" label="Движение" value={c.movement} />
        {!c.fourth && <NumberField name="magic" label="Магия" value={c.magic} />}
      </div>
    </Form>
  </Modal>
}

export function Resources({ c, save, close }: EditorProps) {
  function submit(form: FormData) {
    const wounds = num(form, 'wounds'), maxWounds = num(form, 'maxWounds')
    const fate = num(form, 'fate'), fortune = num(form, 'fortune')
    if (c.fourth) {
      const resilience = num(form, 'resilience'), resolve = num(form, 'resolve')
      const limits = resourceLimits({ ...c, fate, fourth: { ...c.fourth, resilience } })
      if (resolve > limits.resolve || fortune > limits.fortune || wounds > maxWounds)
        throw new Error('Здоровье, удача или решимость превышают максимум.')
      return save({ ...c, wounds, maxWounds, fortune, fate, fourth: { ...c.fourth,
        resilience, resolve, corruption: num(form, 'corruption'), advantage: num(form, 'advantage'),
        woundAdjustment: maxWounds - health(c) } })
    }
    if (wounds > maxWounds) throw new Error('Текущие раны превышают максимум.')
    if (fortune > fate) throw new Error('Очков удачи больше, чем очков судьбы.')
    save({ ...c, wounds, maxWounds, fortune, fate, insanity: num(form, 'insanity') })
  }
  return <Modal title="Состояние" close={close}>
    <Form close={close} submit={submit}>
      <div className="fields">
        <NumberField name="wounds" label={c.fourth ? 'Здоровье' : 'Текущие раны'} value={c.wounds} />
        <NumberField name="maxWounds" label={c.fourth ? 'Макс. здоровье' : 'Максимум ран'} value={c.maxWounds} />
        <NumberField name="fortune" label="Очки удачи" value={c.fortune} />
        <NumberField name="fate" label="Очки судьбы" value={c.fate} />
        {c.fourth ? <>
          <NumberField name="resolve" label="Решимость" value={c.fourth.resolve} />
          <NumberField name="resilience" label="Упорство" value={c.fourth.resilience} />
          <NumberField name="advantage" label="Преимущество" value={c.fourth.advantage} />
          <NumberField name="corruption" label="Скверна" value={c.fourth.corruption} />
        </> : <NumberField name="insanity" label="Очки безумия" value={c.insanity} />}
      </div>
      {c.fourth && <p className="hint">Здоровье по характеристикам и таланту «Здоровяк» — {health(c)}. Разница с введённым максимумом сохранится как поправка.</p>}
    </Form>
  </Modal>
}
