import {SheetCounter,labels} from './SheetCounter'
import {InventoryList} from './InventoryList'
import {AmmoButton} from './Ammo'
import {combinedFeatures,selectedAmmo} from './gear'
import {RangeValue} from './Range'
import {TalentCard} from './TalentList'
import {active,initialValue,talentNotes} from './talentEffects'
import { Qualities } from './Qualities'
import { MagicCard, spellThreshold, castingValue, fromGrimoire } from './MagicList'
import { useState } from 'react'
import { UserRound, Dices } from 'lucide-react'
import { field, Form, Modal, Edit, Panel, type SheetProps } from './ui'
import { current, loadStatus, fourthKeys, skillTarget, type Character, type Skill } from './model'
import { catalogue4, careerInfo, names4 } from './fourth'
import { zones } from './library'
import { damageText, gear, parts, protection, weapon, weaponTarget, zoneAP, isWorn, toughness } from './gear'


const fields = { height:'Рост',build:'Телосложение',hair:'Волосы',eyes:'Глаза',hand:'Ведущая рука',
  marks:'Особые приметы',faith:'Вера',family:'Семья и связи',personality:'Характер и привычки',fears:'Страхи',
  path:'Карьерный путь',team:'Члены команды',teamShort:'Краткосрочная цель команды',teamLong:'Долгосрочная цель команды',psyche:'Психика' }
const keys = Object.keys(fields) as (keyof typeof fields)[]
const groups = [['Внешность',0,6],['Личность',6,10],['Путь и команда',10,14],['Психика',14,15]] as const

export function Personal({c,save}:SheetProps) {
  const [edit,set]=useState(false)
  const close=()=>set(false)
  return <Panel title="Персонализация" icon={UserRound} action={<Edit what="персонализацию" label onClick={()=>set(true)}/>}>
    <p className="hint">{[c.name,c.gender,c.age,c.origin].filter(Boolean).join(' · ')}</p>
    <div className="personal-grid">{groups.map(([name,start,end])=><article key={name}><h3>{name}</h3>
      {keys.slice(start,end).map(k=><p key={k}><b>{fields[k]}</b> {c.personal?.[k]||'—'}</p>)}</article>)}</div>
    {edit && <Modal title="Персонализация" wide close={close}><Form close={close} submit={data=>{
      const personal=Object.fromEntries(keys.map(k=>[k,field(data,k)])) as Character['personal']
      save({...c,personal})
    }}>{groups.map(([name,start,end])=><div key={name}><h3>{name}</h3>
      <div className="fields">{keys.slice(start,end).map((k,i)=><label key={k}>{fields[k]}
        {start+i<5?<input name={k} maxLength={120} defaultValue={c.personal?.[k]}/>:
          <textarea name={k} maxLength={20000} defaultValue={c.personal?.[k]}/>}</label>)}</div></div>)}
    </Form></Modal>}
  </Panel>
}

export function sheetSkills(c:Character){
  const basic = catalogue4.filter(s=>s.basic)
  const melee = basic.find(s=>s.stat==='ws')!
  basic.splice(basic.indexOf(melee)+1,0,{...melee,name:'Рукопашный бой (основное)'})
  const common = basic.map(s=>c.skills.find(k=>k.name.toLowerCase()===s.name.toLowerCase())??{...s,level:0})
  return [common, c.skills.filter(s=>s.level>0&&!common.includes(s))]
}

export function SheetInventory({c,save,load}:Pick<SheetProps,'c'|'save'>&{load:ReturnType<typeof loadStatus>}){
  return <div className="sheet-inventory">
    <InventoryList c={c} save={save} load={load} sheetRow={(i,open)=>{
      const t=gear(c.items[i])
      const row=load.rows[i]
      return <>
        <div className="sheet-item-name">
          <button type="button" aria-haspopup="dialog" onClick={open}>{t.name}{t.broken?' · Сломано':''}</button>
          {row.space>0&&<small className={row.used>row.space?'overfull':''}>
            Заполнено {row.used} / {row.space}{row.used>row.space?' · Переполнено':''}
          </small>}
          {t.features&&<small><Qualities text={t.features}/></small>}
        </div>
        <div className="sheet-item-values">
          <SheetCounter c={c} save={save} index={i}/>
          <span title={'До упаковки · '+row.raw}>Вес {row.net}</span>
        </div>
      </>
    }}/>
  </div>
}

export function PlayerSheet({c,roll,save}:SheetProps){
  const f=c.fourth!
  const {career,level}=careerInfo(f.levelId)
  const p=c.personal
  const armour=protection(c)
  const load=loadStatus(c)
  const items=c.items.map((t,i)=>({...gear(t),index:i,net:load.rows[i].net}))
  const [common,special]=sheetSkills(c)
  const [talent,setTalent]=useState<number>()
  const [magic,setMagic]=useState<Character['spells'][number]>()
  function check(name:string,value:number|null,skill?:string){
    return <button type="button" disabled={value===null} aria-label={'Проверка · '+name} onClick={()=>roll({name,skill,target:value!})}>
      {value===null?'Не изучен':<><Dices size={14}/>{value}</>}</button>
  }
  function skills(list:Skill[]){
    return <table className="skill-table"><thead><tr><th>Навык</th><th>Хар.</th><th>Шаги</th><th>Итог</th></tr></thead>
      <tbody>{list.map((s,i)=><tr key={i}><td>{s.name}</td><td>{names4[s.stat][0]}</td><td>{s.level}</td><td>{check(s.name,skillTarget(c,s))}</td></tr>)}</tbody></table>
  }
  function facts(data:Record<string,string|number|undefined>){
    return <div className={'facts facts-'+Object.keys(data).length}>{Object.entries(data).map(([k,v])=><div key={k}><small>{k}</small>{v===''?'—':v??'—'}</div>)}</div>
  }
  return <>
    {talent!==undefined&&c.talents[talent]&&<TalentCard entry={c.talents[talent]} fourth controls={{c,save,index:talent}} close={()=>setTalent(undefined)}/>}
    {magic&&<MagicCard entry={magic} fourth close={()=>setMagic(undefined)}/>}<section className="folio">
    <h2>{c.name}</h2>
    {facts({Народ:c.race,Класс:career?.group,Карьера:c.career,Ступень:level?.name,Статус:level?.status,Путь:p?.path,
      Пол:c.gender,Возраст:c.age,Рост:p?.height,Волосы:p?.hair,Глаза:p?.eyes,Родина:c.origin})}
    <h3>Характеристики</h3>
    <div className="paper-scroll"><table className="stat-table"><thead><tr><th>Показатель</th>{fourthKeys.map(k=><th key={k}>{names4[k][0]}</th>)}</tr></thead>
    <tbody>{(['base','advances'] as const).map(key=><tr key={key}><td>{key==='base'?'Начало':'Шаги'}</td>{fourthKeys.map(k=><td key={k}>{key==='base'?initialValue(c,k):c.stats[k]!.advances}</td>)}</tr>)}
    <tr><td>Итог</td>{fourthKeys.map(k=><td key={k}>{check(names4[k][1],current(c,k))}</td>)}</tr></tbody></table></div>
    {load.warning&&<p>{load.warning}</p>}
    {facts({Скорость:load.speed,Шаг:load.speed*2,Бег:load.run,Мотивация:f.motivation,
      'Свободно опыта':c.xp-c.spentXP,Потрачено:c.spentXP,Всего:c.xp})}
    <div className="paper-steps">{(Object.keys(labels) as (keyof typeof labels)[]).map(key=>
      <div key={key}>{labels[key]} <SheetCounter c={c} save={save} resource={key}/></div>)}</div>
    <h3>Общие навыки</h3>
    <div className="paper-pair">{skills(common.slice(0,13))}{skills(common.slice(13))}</div>
    <div className="paper-pair"><div><h3>Профессиональные навыки и специализации</h3>{special.length?skills(special):'—'}</div>
    <div><h3>Таланты и черты</h3>{c.talents.map((t,i)=><p key={i}><button type="button" aria-haspopup="dialog" onClick={()=>setTalent(i)}>{f.autoTalents&&active(c,t)&&"✓ "}{t.name} · {t.rank??1}</button> {talentNotes(t)}</p>)}</div></div>
    <h3>Оружие</h3>
    <div className="paper-scroll"><table className="weapon-table"><thead><tr><th>Название / тип</th><th>Навык</th><th>Бросок</th><th>Урон</th><th>Длина / дальность</th><th>Вес</th><th>Особенности</th></tr></thead>
    <tbody>{items.filter(t=>weapon(t)&&isWorn(t)).map((t,i)=><tr key={i}><td><b>{t.name}</b><br/>{t.type} · {t.hand}<br/><SheetCounter c={c} save={save} index={t.index}/><AmmoButton c={c} save={save} index={t.index}/></td><td>{t.skill}</td>
      <td>{t.broken?"Сломано":check(t.name,weaponTarget(c,t),t.skill)}</td><td>{damageText(c,t)}</td><td><RangeValue c={c} item={t}/></td><td>{t.net}</td><td><Qualities text={combinedFeatures(t,selectedAmmo(c,t))||'—'}/></td></tr>)}</tbody></table></div>
    <h3>Броня</h3>
    <small>В защите каждой зоны учтён бонус выносливости +{toughness(c)}</small>
    {facts(Object.fromEntries(parts.map(k=>[zones[k],armour[k]])))}
    <div className="paper-scroll"><table className="armour-table"><thead><tr><th>Название / тип</th><th>Зоны</th><th>КБ</th><th>Вес</th><th>Особенности</th></tr></thead>
      <tbody>{items.filter(t=>t.category==='armour'&&isWorn(t)).map((t,i)=><tr key={i}><td><b>{t.name}</b><br/>{t.type}{t.broken?' · Сломано':''}<br/><SheetCounter c={c} save={save} index={t.index}/></td>
        <td>{t.zones?.map(z=><div key={z}>{zones[z]}</div>)}</td><td>{t.zones?.map(z=><div key={z}>{zoneAP(t,z)} / {t.ap??0}</div>)}</td><td>{t.net}</td><td>{t.features?<Qualities text={t.features}/>:'—'}</td></tr>)}</tbody></table></div>
    <div className="paper-pair"><div><h3>Имущество и деньги</h3>
      <SheetInventory c={c} save={save} load={load}/>
      {facts({Кроны:c.gold,Шиллинги:c.silver,Пенни:c.copper,Вес:load.total,Предел:load.limit})}
      <h3>Магия и чудеса</h3>{c.spells.map((s,i)=><p key={i}><button aria-haspopup="dialog" onClick={()=>setMagic(s)}>{s.name}{fromGrimoire(s)&&' · Гримуар'}{spellThreshold(s,true)&&' · '+spellThreshold(s,true)+' '+castingValue(s)}</button> {s.notes}</p>)}</div>
      <div><h3>Амбиции и команда</h3>{facts({'Ближайшая цель':f.shortGoal,'Долгосрочная цель':f.longGoal,Команда:f.party,Участники:p?.team,
        'Ближайшая цель группы':p?.teamShort,'Долгосрочная цель группы':p?.teamLong})}
      <h3>Психика и состояния</h3><p>{p?.psyche}</p><p>{f.effects}</p></div></div>
  </section></>
}
