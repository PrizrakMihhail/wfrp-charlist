import {useState} from 'react'
import {Plus,Trash2} from 'lucide-react'
import {allowed,defaults,useContent} from './content'
import {fourthKeys,type Skill} from './model'
import {names4} from './fourth'
import {field} from './ui'
import skills from './data/4e/skills.json'
import {learnableTalents as talents} from './talentEffects'

const levels=[5,5,5,3,3,3]
const own='__custom'

export function readPick(data:FormData,key:string,skill:boolean,gaps:string[],content=defaults){
    const choice=field(data,key)
    if(!choice) return
    const template=(skill?skills:talents).find(t=>t.name===choice&&allowed(t,content))
    if(!template&&choice!==own) throw new Error('Проверьте выбранные навыки и таланты.')
    const spec=field(data,key+'-detail')
    const name=choice===own?spec:spec?choice.split(' (')[0]+' ('+spec+')':choice
    if(!name){gaps.push(skill?'Не указано название навыка':'Не указано название таланта');return}
    if(name.length>120) throw new Error('Сократите название до 120 символов.')
    return name
  }
export function readSkill(data:FormData,key:string,level:number,gaps:string[],content=defaults):Skill|undefined{
    const name=readPick(data,key,true,gaps,content)
    if(!name) return
    const template=skills.find(s=>s.name===field(data,key))
    const stat=fourthKeys.find(k=>k===(template?.stat??field(data,key+'-stat')))
    if(!stat) throw new Error('Укажите характеристику пользовательского навыка.')
    return {name,level,stat,basic:template?.basic??data.has(key+'-basic')}
}

export function customAncestry(data:FormData,gaps:string[],content=defaults){
  const selected:Skill[]=[]
  const learned:{name:string;rank:number;notes:string}[]=[]
  levels.forEach((level,i)=>{
    const key='raceSkill'+i
    const skill=readSkill(data,key,level,gaps,content)
    if(skill) selected.push(skill)
  })
  for(const key of data.keys()){
    if(!/^raceTalent\d+$/.test(key)) continue
    const name=readPick(data,key,false,gaps,content)
    if(name) learned.push({name,rank:1,notes:''})
  }
  if(!learned.length) gaps.push('Не выбраны таланты пользовательской расы')
  return {skills:selected,talents:learned}
}

export function Pick({id,title,skill=false}:{id:string;title:string;skill?:boolean}){
  const content=useContent()
  const [value,set]=useState('')
  const list=skill?skills:talents
  const specialization=skill?skills.find(t=>t.name===value)?.group:value.includes(' (')
  return <div className="race-pick">
    <label>{title}<select name={id} value={value} onChange={e=>set(e.target.value)}>
      <option value="">Не выбрано</option>
      <option value={own}>{skill?'Свой навык':'Свой талант'}</option>
      {list.filter(t=>allowed(t,content)).map(t=><option key={t.name}>{t.name}</option>)}
    </select></label>
    {(value===own||specialization)&&<input key={value} name={id+'-detail'} maxLength={value===own?120:117-value.split(' (')[0].length}
      placeholder={value===own?'Название':'Специализация'} aria-label={title+' · '+(value===own?'Название':'Специализация')}/>}
    {skill&&value===own&&<>
      <label>Характеристика<select name={id+'-stat'}>
        {fourthKeys.map(k=><option key={k} value={k}>{names4[k][1]}</option>)}
      </select></label>
      <label><input type="checkbox" name={id+'-basic'}/>Базовый навык</label>
    </>}
  </div>
}

export function CustomAncestry(){
  const [ids,setIds]=useState([0])
  return <>
    <section>
      <h3>Таланты расы</h3>
      <p className="hint">Выберите таланты из справочника или укажите свои по согласованию с ведущим.</p>
      {ids.map((id,i)=><div className="race-talent" key={id}>
        <Pick id={'raceTalent'+id} title={'Талант '+(i+1)}/>
        {ids.length>1&&<button type="button" className="icon" aria-label={'Убрать талант '+(i+1)}
          onClick={()=>setIds(ids.filter(n=>n!==id))}><Trash2 size={16}/></button>}
      </div>)}
      <button type="button" className="quiet" onClick={()=>setIds([...ids,ids.at(-1)!+1])}><Plus/>Добавить талант</button>
    </section>
    <section>
      <h3>Навыки расы</h3>
      <p className="hint">Выберите три навыка на +5 и три на +3. Для групповых навыков можно указать специализацию.</p>
      <div className="start-grid">{levels.map((level,i)=>
        <Pick skill key={i} id={'raceSkill'+i} title={'Навык '+(i+1)+' · +'+level}/>
      )}</div>
    </section>
  </>
}
