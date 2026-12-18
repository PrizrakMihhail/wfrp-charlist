import {Anvil, Check, ChevronDown, Moon, Sun} from 'lucide-react'
import {useEffect, useRef, useState} from 'react'

const themes = [
  {id:'light', name:'Светлая', icon:Sun, color:'#f6edd8'},
  {id:'dark', name:'Тёмная', icon:Moon, color:'#131313'},
  {id:'dwarven', name:'Дварфийская', icon:Anvil, color:'#10181b'},
] as const

export function ThemeSwitch(){
  const [theme,setTheme]=useState(()=>themes.find(t=>t.id===document.documentElement.dataset.theme)??themes[0])
  const [open,setOpen]=useState(false)
  const picker=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    document.documentElement.dataset.theme=theme.id
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme.color)
  },[theme])
  useEffect(()=>{
    if(!open) return
    function outside(e:Event){
      if(!picker.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
    }
  },[open])
  function close(){
    setOpen(false)
    trigger.current?.focus()
  }
  return <div ref={picker} className="theme-picker" onKeyDown={e=>{if(e.key==='Escape') close()}}>
    <button ref={trigger} className="theme-switch outline" title="Тема интерфейса"
      aria-label={'Тема интерфейса · '+theme.name} aria-expanded={open} onClick={()=>setOpen(!open)}>
      <theme.icon size={18}/><ChevronDown size={13}/>
    </button>
    {open&&<div className="theme-list popup" role="group" aria-label="Тема интерфейса">
      {themes.map(t=><button key={t.id} aria-pressed={t===theme} onClick={()=>{
        setTheme(t)
        try {localStorage.setItem('wfrp.theme',t.id)} catch { /* Session only */ }
        close()
      }}>
        <t.icon size={18}/>{t.name}{t===theme&&<Check size={16}/>}
      </button>)}
    </div>}
  </div>
}
