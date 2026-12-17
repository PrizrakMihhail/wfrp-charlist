import {SheetCounter} from './SheetCounter'
import {AmmoButton} from './Ammo'
import {combinedFeatures,selectedAmmo} from './gear'
import {RangeValue} from './Range'
import {active,initialValue} from './talentEffects'
import { useState, type ReactNode } from 'react'
import { sheetSkills } from './Player'
import { current, skillTarget, fourthKeys, loadStatus, corruptionLimit, type Character, type Skill } from './model'
import { names4, careerInfo } from './fourth'
import { gear, weapon, isWorn, weaponTarget, zoneAP, protection, toughness, damageText, type Item } from './gear'
import { zones } from './library'
import { Resources } from './Editors'
import { TalentCard, talentInfo } from './TalentList'
import { MagicCard, magicInfo, spellThreshold, castingValue, fromGrimoire } from './MagicList'
import { ItemCard } from './InventoryList'
import { Qualities } from './Qualities'
import type { SheetProps } from './ui'
import './classic.css'

function Block({title,children}:{title:string;children:ReactNode}){
  return <section><h3>{title}</h3>{children}</section>
}
function Grid({heads,rows}:{heads:string[];rows:ReactNode[][]}){
  return <table><thead><tr>{heads.map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{rows.length?rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>):
      <tr><td colSpan={heads.length}>—</td></tr>}</tbody></table>
}
function Fields({values}:{values:Record<string,ReactNode>}){
  return <dl>{Object.entries(values).map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v===''?'—':v??'—'}</dd></div>)}</dl>
}
function Protection({c}:{c:Character}){
  const totals=protection(c)
  const locations={head:'01–09',leftArm:'10–24',rightArm:'25–44',body:'45–79',leftLeg:'80–89',rightLeg:'90–00'}
  return <Block title="Защита по зонам">
    <div className="hit-map">
      <svg viewBox="0 0 100 200" aria-hidden="true">
        <ellipse cx="50" cy="16" rx="12" ry="15"/>
        <path d="M43 25L42 31Q19 35 19 43L14 71 4 99 5 113 12 111 14 100 26 75 31 54 35 79 30 100 32 139 33 184 25 193 25 197 42 196 45 150 50 114 55 150 58 196 75 197 75 193 67 184 68 139 70 100 65 79 69 54 74 75 86 100 88 111 95 113 96 99 86 71 81 43Q81 35 58 31L57 25Z"/>
      </svg>
      {(Object.keys(locations) as (keyof typeof locations)[]).map(k=><div key={k} className={k}>
        {zones[k]}<b>{totals[k]}</b><small>{locations[k]}</small>
      </div>)}
    </div>
    <p>Включён бонус выносливости +{toughness(c)}</p>
  </Block>
}

export function ClassicSheet({c,roll,save}:SheetProps){
  const f=c.fourth!,p=c.personal
  const {career,level}=careerInfo(f.levelId)
  const [common,special]=sheetSkills(c)
  const [talent,setTalent]=useState<number>()
  const [modal,open]=useState<ReactNode>()
  const close=()=>open(undefined)
  function check(name:string,value:number|null,skill?:string){
    return value===null?'—':<button className="test-value" aria-label={'Проверка · '+name+' · '+value} onClick={()=>roll({name,skill,target:value})}>{value}</button>
  }
  function skills(title:string,list:Skill[]){
    return <Block title={title}><Grid heads={['Навык','Хар.','Шаги','Итог']} rows={list.map(s=>[
      s.name,names4[s.stat][0],s.level,check(s.name,skillTarget(c,s))
    ])}/></Block>
  }
  const load=loadStatus(c)
  const all=c.items.map((t,i)=>({...gear(t),index:i,net:load.rows[i].net}))
  const arms=all.filter(t=>weapon(t)&&isWorn(t))
  const armour=all.filter(t=>t.category==='armour'&&isWorn(t))
  const belongings=all.filter(t=>!isWorn(t)||(!weapon(t)&&t.category!=='armour'))
  const weight=(items:typeof all)=>Number(items.reduce((n,t)=>n+t.net,0).toFixed(6))
  function itemName(t:Item){
    return <button aria-haspopup="dialog" onClick={()=>open(<ItemCard c={c} item={t} close={close}/>)}>{t.name}{t.broken?' · Сломано':''}</button>
  }
  function heading(no:string,title:string){
    return <div className="classic-head"><span>WFRP · IV</span><h2>{c.name}</h2><span>{no} · {title}</span></div>
  }
  return <>{modal}
    {talent!==undefined&&c.talents[talent]&&<TalentCard entry={c.talents[talent]} fourth controls={{c,save,index:talent}} close={()=>setTalent(undefined)}/>}
    <div className="classic" lang="ru">
    <div className="classic-page">
      {heading('I','Персонаж')}
      <div className="classic-columns primary-data">
        <div>
          <div className="bio">
            <Fields values={{Народ:c.race,Класс:career?.group,Карьера:c.career,Ступень:level?.name,Статус:level?.status,Путь:p?.path}}/>
            <Fields values={{Возраст:c.age,Пол:c.gender,Рост:p?.height,Волосы:p?.hair,Глаза:p?.eyes,Родина:c.origin}}/>
          </div>
          <div className="classic-columns stats-block">
            <Block title="Характеристики">
              <Grid heads={['',...fourthKeys.map(k=>names4[k][0])]} rows={[
                ['Начало',...fourthKeys.map(k=>initialValue(c,k))],
                ['Шаги',...fourthKeys.map(k=>c.stats[k]!.advances)],
                ['Итог',...fourthKeys.map(k=>check(names4[k][1],current(c,k)))],
              ]}/>
            </Block>
            <Block title="Ресурсы">
              <button className="resource-editor" aria-haspopup="dialog" onClick={()=>open(<Resources c={c} save={save} close={close}/>)}>Изменить ресурсы</button>
              <Fields values={{Судьба:<SheetCounter c={c} save={save} resource="fate"/>,Удача:<SheetCounter c={c} save={save} resource="fortune"/>,Упорство:<SheetCounter c={c} save={save} resource="resilience"/>,Решимость:<SheetCounter c={c} save={save} resource="resolve"/>}}/>
              <Fields values={{Скорость:load.speed,Шаг:load.speed*2,Бег:load.run}}/>
            </Block>
          </div>
          {load.warning&&<p>{load.warning}</p>}
          <div className="classic-columns skill-block">
            {skills('Общие навыки',common.slice(0,13))}
            {skills('Общие навыки',common.slice(13))}
            {skills('Профессиональные',special)}
          </div>
        </div>
        <div>
          <Block title="Опыт"><Fields values={{Свободно:c.xp-c.spentXP,Потрачено:c.spentXP,Всего:c.xp}}/></Block>
          <Block title="Таланты и черты"><Grid heads={['Название','Ур.','Проверки / заметки']} rows={c.talents.map((t,index)=>[
            <button aria-haspopup="dialog" onClick={()=>setTalent(index)}>{f.autoTalents&&active(c,t)&&"✓ "}{t.name}</button>,
            t.rank??1,(!t.trait&&talentInfo(t.name)?.checks&&(!t.notes||t.notes.startsWith('Таланты · Максимум — ')))?talentInfo(t.name)?.checks:t.notes||'—'
          ])}/></Block>
          <Block title="Личные амбиции"><Fields values={{Краткосрочная:f.shortGoal,Долгосрочная:f.longGoal,Мотивация:f.motivation}}/></Block>
          <Block title={f.party||'Команда'}><Fields values={{Участники:p?.team,Краткосрочная:p?.teamShort,Долгосрочная:p?.teamLong}}/></Block>
        </div>
      </div>
    </div>
    <div className="classic-page">
      {heading('II','Снаряжение и магия')}
      <div className="classic-columns secondary-data">
        <div>
          <Block title="Броня"><Grid heads={['Название','Зона','КБ','Вес','Особенности']} rows={armour.map(t=>[
            <>{itemName(t)}<br/><SheetCounter c={c} save={save} index={t.index}/></>,t.zones?.map(z=><div key={z}>{zones[z]}</div>),t.zones?.map(z=><div key={z}>{zoneAP(t,z)}</div>),t.net,<Qualities text={t.features||'—'}/>
          ])}/></Block>
          <div className="classic-columns pack-block">
            <Block title="Имущество"><Grid heads={['Название','Кол.','Вес']} rows={belongings.map(t=>[itemName(t),<SheetCounter c={c} save={save} index={t.index}/>,weight([t])])}/></Block>
            <Block title="Нагрузка"><Fields values={{Оружие:weight(arms),Броня:weight(armour),Вещи:weight(belongings),Монеты:load.money.net,Всего:load.total,Предел:load.limit}}/></Block>
          </div>
        </div>
        <div>
          <Protection c={c}/>
          <Block title="Деньги"><Fields values={{Кроны:c.gold,Шиллинги:c.silver,Пенни:c.copper}}/></Block>
        </div>
        <div>
          <Block title="Здоровье"><Fields values={{Здоровье:<SheetCounter c={c} save={save} resource="wounds"/>,Преимущество:<SheetCounter c={c} save={save} resource="advantage"/>}}/></Block>
          <Block title="Психика"><p>{p?.psyche||'—'}</p></Block>
          <Block title="Скверна и состояния"><Fields values={{Скверна:<SheetCounter c={c} save={save} resource="corruption"/>,Порог:corruptionLimit(c)}}/><p>{f.effects||'—'}</p></Block>
        </div>
      </div>
      <div className="classic-columns lower-data">
        <Block title="Оружие"><Grid heads={['Название','Навык','Бросок','Вес','Длина / дальн.','Урон','Особенности']} rows={arms.map(t=>[
          <>{itemName(t)}<br/><SheetCounter c={c} save={save} index={t.index}/><AmmoButton c={c} save={save} index={t.index}/></>,t.skill,check(t.name,weaponTarget(c,t),t.skill),t.net,<RangeValue c={c} item={t}/>,damageText(c,t),<Qualities text={combinedFeatures(t,selectedAmmo(c,t))||'—'}/>
        ])}/></Block>
        <Block title="Заклинания и молитвы"><Grid heads={['Название','Порог / УУ','Дальность','Цель','Длит.','Школа / заметки']} rows={c.spells.map(s=>{
          const info=magicInfo(s)
          return [<button aria-haspopup="dialog" onClick={()=>open(<MagicCard entry={s} fourth close={close}/>)}>{s.name}{fromGrimoire(s)&&' · Гримуар'}</button>,
            spellThreshold(s,true)?castingValue(s):'—',info?.range,info?.target,info?.duration,s.notes.startsWith('Заклинания · '+info?.group+' · Порог ')?info?.group:s.notes||info?.group]
        })}/></Block>
      </div>
    </div>
  </div></>
}
