import {memo,useEffect,useRef,useState} from 'react'
import {ClassicSheet} from './ClassicSheet'
import {PlayerSheet} from './Player'
import {standardRates} from './wallet'
import {recalc} from './model'
import {BookOpen,Coins,Library,Medal} from 'lucide-react'
import {Form,Panel,type SheetProps} from './ui'
import {useContent,type ContentOptions} from './content'
import {defaultCoinRate} from './load'
import './settings.css'

export type SheetView='classic'|'main'
type Props=Pick<SheetProps,'c'|'save'>&{
  view:SheetView
  apply:(view:SheetView,options:ContentOptions)=>void
  close:()=>void
}
const Preview=memo(function Preview({c,view}:{c:Props['c'];view:SheetView}){
  const frame=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const node=frame.current!
    const observer=new ResizeObserver(([entry])=>node.style.setProperty('--scale',String(entry.contentRect.width/980)))
    observer.observe(node)
    return ()=>observer.disconnect()
  },[])
  const Sheet=view==='classic'?ClassicSheet:PlayerSheet
  return <div ref={frame} inert aria-hidden="true" className="preview-frame">
    <div><Sheet c={c} save={()=>{}} roll={()=>{}}/></div>
  </div>
})

export function Settings({c,save,view,apply,close}:Props){
  const options=useContent()
  const [sheet,setSheet]=useState(view)
  const [weight,setWeight]=useState(c.countCoinWeight===true)
  const [rate,setRate]=useState(String(c.coinsPerWeight??defaultCoinRate))
  return <div className="container settings-page">
    <button className="outline" onClick={close}>← К персонажу</button>
    <h1>Настройки</h1>
    <Panel icon={BookOpen} title="Вид листа персонажа">
      <div className="sheet-previews" role="group" aria-label="Вид листа">
        {(['classic','main'] as const).map(v=><div key={v}>
          <Preview c={c} view={v}/>
          <button className="preview-choice" type="button" aria-pressed={sheet===v} onClick={()=>setSheet(v)}>
            {v==='classic'?'Классический':'Основной'}
          </button>
        </div>)}
      </div>
    </Panel>
    <Form close={close} submit={data=>{
      const entered=Number(rate)
      const coinsPerWeight=Number.isInteger(entered)&&entered>=1&&entered<=999999?entered:c.coinsPerWeight
      const changedRate=coinsPerWeight!==(c.coinsPerWeight??defaultCoinRate)
      const silverPerGold=Number(data.get('silverPerGold'))
      const copperPerSilver=Number(data.get('copperPerSilver'))
      const changedExchange=silverPerGold!==(c.silverPerGold??standardRates.silverPerGold)
        ||copperPerSilver!==(c.copperPerSilver??standardRates.copperPerSilver)
      const autoTalents=data.has('autoTalents')
      const next={...c,countCoinWeight:weight,coinsPerWeight,silverPerGold,copperPerSilver}
      if(c.fourth&&autoTalents!==!!c.fourth.autoTalents)
        save(recalc({...next,fourth:{...c.fourth,autoTalents}}))
      else if(weight!==(c.countCoinWeight===true)||changedRate||changedExchange) save(next)
      apply(sheet,{legacy:data.has('legacy'),homebrew:data.has('homebrew')})
    }}>
      <Panel icon={Library} title="Справочники">
        <label><input type="checkbox" name="legacy" defaultChecked={options.legacy}/>
          <span>Устаревший контент<small>Показывать записи с пометкой «неактуально».</small></span></label>
        <label><input type="checkbox" name="homebrew" defaultChecked={options.homebrew}/>
          <span>Домашние правила<small>Показывать записи из источника «Домашнее правило».</small></span></label>
        <p className="hint">Вид листа и фильтры действуют для всех персонажей в этом браузере. Уже выбранные записи сохраняются.</p>
      </Panel>
      <Panel icon={Medal} title="Таланты">
        <label><input type="checkbox" name="autoTalents" defaultChecked={!!c.fourth?.autoTalents}/>
          <span>Автоматическое применение талантов<small>Показывать кнопки активации у талантов персонажа «{c.name}».</small></span></label>
        <p className="hint">Активные таланты меняют показатели и добавляют бонусы к успешным проверкам. Условия проверки можно уточнить перед броском.</p>
        <p className="hint">При отключении вернутся обычные расчёты здоровья, нагрузки, удачи, решимости и скверны. Выбор талантов сохранится.</p>
      </Panel>
      <Panel icon={Coins} title="Курс обмена">
        <div className="fields">
          <label>Шиллингов за 1 крону<input type="number" name="silverPerGold" inputMode="numeric"
            min={1} max={999999} required defaultValue={c.silverPerGold??standardRates.silverPerGold}/></label>
          <label>Пенни за 1 шиллинг<input type="number" name="copperPerSilver" inputMode="numeric"
            min={1} max={999999} required defaultValue={c.copperPerSilver??standardRates.copperPerSilver}/></label>
        </div>
        <p className="hint">Курс действует для «{c.name}». Изменение курса не пересчитывает имеющиеся монеты.</p>
      </Panel>
      <Panel icon={Coins} title="Вес монет">
        <label><input type="checkbox" checked={weight} onChange={e=>setWeight(e.target.checked)}/>Учитывать вес монет</label>
        <label>Монет на единицу нагрузки<input type="number" inputMode="numeric" min={1} max={999999} required disabled={!weight}
          value={rate} onChange={e=>setRate(e.target.value)}/></label>
        <p className="hint">Только для персонажа «{c.name}». Учёт веса по умолчанию выключен. Стандартная норма — {defaultCoinRate} монет на единицу веса.</p>
      </Panel>
    </Form>
  </div>
}
