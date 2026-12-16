import { useState } from 'react'
import { Flag, Plus } from 'lucide-react'
import { ambitions, goalText, resolveGoal, saveGoal, type Goal } from './ambitions'
import { Edit, field, Form, Modal, Panel, type SheetProps } from './ui'
import './ambitions.css'

type Action = 'write'|'complete'|'abandon'
const groups: {name:string;keys:Goal[]}[]=[
  {name:'Личные',keys:['shortGoal','longGoal']},
  {name:'Командные',keys:['teamShort','teamLong']},
]
export function Ambitions({c,save}:Pick<SheetProps,'c'|'save'>){
  const [dialog,show]=useState<{key:Goal;action:Action;text:string}>()
  const close=()=>show(undefined)
  function open(key:Goal,action:Action){
    show({key,action,text:goalText(c,key)})
  }
  function editor({key,action,text}:NonNullable<typeof dialog>){
    const {term,group,reward}=ambitions[key]
    const write=action==='write'
    const complete=action==='complete'
    const title=write?(text?'Изменить амбицию':'Добавить амбицию'):complete?'Подтвердить выполнение?':'Отказаться от амбиции?'
    const label=write?(text?'Сохранить':'Добавить'):complete?'Получить '+reward+' опыта':'Отказаться'
    return <Modal title={title} close={close}>
      <Form label={label} danger={action==='abandon'} close={close} submit={data=>{
        if(goalText(c,key)!==text) throw new Error('Амбиция изменилась. Откройте её заново.')
        save(write?saveGoal(c,key,field(data,'goal')):resolveGoal(c,key,action))
      }}>
        <p className="hint">{group} · {term} · +{reward} опыта</p>
        {write?<label>Амбиция<textarea name="goal" defaultValue={text} required maxLength={20000} placeholder="Чего вы хотите достичь?"/></label>:<>
          <p className="goal-text">{text}</p>
          <p className="hint">{complete?
            'Персонаж «'+c.name+'» получит '+reward+' опыта. Выполнение будет записано в журнал.' :
            'Амбиция будет удалена без начисления опыта.'}</p>
        </>}
      </Form>
    </Modal>
  }
  return <Panel title="Амбиции" icon={Flag} className="ambitions">
    {groups.map(({name,keys})=><section key={name}>
      <h3>{name}</h3>
      {keys.map(key=>{
        const text=goalText(c,key)
        const {term,reward,group}=ambitions[key]
        const title=group+' '+term.toLowerCase()+' амбиция'
        return <div key={key} className="goal-row">
          <div className="goal-heading"><b>{term}</b><span>+{reward} опыта</span>
            {text?<Edit what={'амбицию · '+title} onClick={()=>open(key,'write')}/>:
              <button className="quiet" aria-label={'Добавить · '+title} onClick={()=>open(key,'write')}><Plus size={16}/>Добавить</button>}
          </div>
          {text&&<>
            <p className="goal-text">{text}</p>
            <div className="goal-actions">
              <button className="quiet" onClick={()=>open(key,'complete')}>Выполнено</button>
              <button className="quiet" onClick={()=>open(key,'abandon')}>Отказаться</button>
            </div>
          </>}
        </div>
      })}
    </section>)}
    {dialog&&editor(dialog)}
  </Panel>
}
