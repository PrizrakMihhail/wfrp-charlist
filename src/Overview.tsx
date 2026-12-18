import {initialValue,ranks} from './talentEffects'
import {TalentList} from './TalentList'
import { Experience } from './Development'
import { useState } from 'react'
import { Eye, Hand, Flag, Gem, Activity, ArrowRight, BicepsFlexed, BookOpen, Clover, Drama, Feather, Flame,
  Footprints, Heart, Medal, Minus, Plus, ScrollText, Shield, ShieldPlus, Skull, Sparkles,
  Swords, Target, Zap, type LucideIcon } from 'lucide-react'
import { loadStatus, fourthKeys, statKeys, statsOf, skillTarget, type Skill, resourceLimits, corruptionLimit } from './model'
import { labels2, names4, careerInfo } from './fourth'
import peoples from './data/4e/peoples.json'
import { Edit, Panel, type SheetProps } from './ui'
import { Characteristics, Resources } from './Editors'

const icons = [Swords, Target, BicepsFlexed, Shield, Feather, BookOpen, Flame, Drama]

export function Overview({ c, save, roll, navigate, changeCounter }: SheetProps & {
  navigate: (id: 'skills' | 'talents' | 'development') => void
  changeCounter: SheetProps['save']
}) {
  const [dialog, setDialog] = useState<'stats' | 'state'>()
  const close = () => setDialog(undefined)
  const stats = statsOf(c)
  const load=loadStatus(c)
  const limits = resourceLimits(c)
  const fourth = c.fourth
  const keys = fourth ? fourthKeys : statKeys
  const statNames = fourth ? names4 : labels2
  const { career, level } = careerInfo(fourth?.levelId ?? 0)
  const people = !c.customRace && peoples.find(p => p.name === c.race)
  const secondary: [string, number, LucideIcon][] = fourth ? [
    ['Скорость', load.speed, Footprints], ['Шаг', load.speed * 2, Footprints], ['Бег', load.run, Zap],
    ['Судьба', c.fate, Clover], ['Упорство', fourth.resilience, Gem],
    ['Порог скверны', corruptionLimit(c), Skull],
  ] : [
    ['Атаки', c.attacks, Zap], ['Бонус силы', Math.floor(stats.s / 10), BicepsFlexed],
    ['Бонус вын.', Math.floor(stats.t / 10), ShieldPlus], ['Движение', c.movement, Footprints],
    ['Магия', c.magic, Sparkles], ['Судьба', c.fate, Clover],
  ]
  function track(key: 'wounds' | 'fortune' | 'insanity' | 'resolve' | 'corruption' | 'advantage', name: string, icon: LucideIcon, max?: number) {
    const Icon = icon
    const main = key === 'wounds' || key === 'fortune' || key === 'insanity'
    const amount = main ? c[key] : fourth![key]
    const adjust = (value: number) => changeCounter(main
      ? { ...c, [key]: value } : { ...c, fourth: { ...fourth!, [key]: value } })
    return <div className={'track ' + key}>
      <Icon className="resource-icon" size={27} />
      <div className="track-info">
        <div className="split"><span>{name}</span>
          <div className="total"><b>{amount}</b>{max !== undefined && <span> / {max}</span>}</div>
        </div>
        {max !== undefined && <div className={'bar ' + (max < 2 || max > 24 ? 'smooth' : '')}
          style={{ backgroundSize: (100 / (max || 1)) + '% 100%' }}>
          <div style={{ width: (100 * amount / (max || 1)) + '%' }} />
        </div>}
      </div>
      <div className="steps">
        <button disabled={amount === 0} onClick={() => adjust(amount - 1)} aria-label={name + ' −1'}><Minus /></button>
        <button disabled={amount >= (max ?? 999)} onClick={() => adjust(amount + 1)} aria-label={name + ' +1'}><Plus /></button>
      </div>
    </div>
  }
  const trained = c.skills.filter(s => s.level > 0)
  function quickCheck(s: Skill, i: number) {
    const target = skillTarget(c, s)!
    return <button key={i} className="quick" onClick={() => roll({ name: s.name, target })}>
      <span>{s.name}</span><small>{statNames[s.stat][0]}</small><b>{target}%</b></button>
  }
  return <div className="dashboard">
    <Panel title="Характеристики" icon={Swords} className="stats" action={<Edit what="характеристики" onClick={() => setDialog('stats')} />}>
      <div className="stat-grid" role="group" aria-label="Основные характеристики">
        <div aria-hidden="true" className="stat-labels">
          <span />
          <span>Начальные</span><span>Прирост</span><span>Текущие</span>
        </div>
        {keys.map((key, index) => {
          const Icon = fourth ? [Swords, Target, BicepsFlexed, Shield, Eye, Feather, Hand, BookOpen, Flame, Drama][index] : icons[index]
          const base=initialValue(c,key), advances=c.stats[key]!.advances
          const [short, name] = statNames[key]
          return <button key={key} className="stat" title={name + ' · Проверка к100'} aria-label={'Проверка · ' + name + ' · ' + stats[key]}
            aria-description={'Начальное значение ' + base + ', прирост ' + advances}
            onClick={() => roll({ name, target: stats[key] })}>
            <span className="stat-head"><Icon />{short}</span>
            <span>{base}</span>
            <span className={advances ? 'increase' : 'muted'}>{advances ? '+' + advances : '—'}</span>
            <strong>{stats[key]}</strong>
          </button>
        })}
      </div>
      <div className="secondary">
        {secondary.map(([name, value, Icon]) => <div key={name}>
          <div><Icon size={18}/><strong>{value}</strong></div><span>{name}</span>
        </div>)}
      </div>
      {!!ranks(c,25)&&<p className="hint">Инициатива для очерёдности хода · {stats.i+10*ranks(c,25)}</p>}
      {load.warning&&<p className="error">{load.warning}</p>}
    </Panel>
    <Panel title="Состояние" icon={Activity} className="condition" action={<Edit what="состояние" onClick={() => setDialog('state')} />}>
      {track('wounds', fourth ? 'Здоровье' : 'Раны', Heart, c.maxWounds)}
      {track('fortune', 'Удача', Clover, limits.fortune)}
      {fourth ? <>
        {track('resolve', 'Решимость', Gem, limits.resolve)}
        {track('advantage', 'Преимущество', Zap)}
        {track('corruption', 'Скверна', Skull)}
      </> : track('insanity', 'Безумие', Skull)}
    </Panel>
    <Experience c={c} save={save} open={()=>navigate('development')}/>
    <Panel title="Изученные навыки" icon={ScrollText} className="checks"
      action={<button className="quiet" onClick={() => navigate('skills')}>Все навыки <ArrowRight /></button>}>
      {trained.length ? <div className="quick-list">{trained.slice(0, 8).map(quickCheck)}</div> :
        <button className="outline" onClick={() => navigate('skills')}><Plus />Добавить навык</button>}
    </Panel>
    <div className="overview-aside">
    <Panel title="Таланты" icon={Medal} className="summary"
      action={<button className="quiet" onClick={() => navigate('talents')}>Все таланты <ArrowRight /></button>}>
      {c.talents.length ? fourth?.autoTalents?<TalentList c={c} save={save}/>:<ul>{c.talents.slice(0, 6).map((t, i) => <li key={i}>{t.name}</li>)}</ul> :
        <button className="outline" onClick={() => navigate('talents')}><Plus />Добавить талант</button>}
    </Panel>
    {fourth && people && <Panel title="Народ" icon={Drama} className="ancestry">
      <h3>{people.name}</h3>
      <p>Навыки — {people.skills}.</p>
      <p>Таланты — {people.talents}.</p>
    </Panel>}
    </div>
    {fourth && <Panel title="Карьера" icon={Flag} className="progression">
      {level && career && <>
        <h3>{career.group} · {career.name} · {level.tier}. {level.name}</h3>
        <p>Сословие — {level.status}. Заработок — {career.income}.</p>
        <p>Развитие — {fourthKeys.filter(k => career.advances[k] && career.advances[k] <= level.tier).map(k => names4[k][1]).join(', ')}.</p>
        <p>Навыки ступени — {level.skills}.</p>
        <p>Таланты — {level.talents}.</p>
        <p>Имущество — {level.equipment || '—'}.</p>
      </>}
      {fourth.motivation && <p>Мотивация — {fourth.motivation}</p>}
      {fourth.sign && <p>Звёздный знак — {fourth.sign}</p>}
      {fourth.effects && <p>Состояния — {fourth.effects}</p>}
      {!level && <p>Выберите карьеру в профиле персонажа.</p>}
    </Panel>}
    {dialog === 'stats' && <Characteristics c={c} save={save} close={close} />}
    {dialog === 'state' && <Resources c={c} save={save} close={close} />}
  </div>
}
