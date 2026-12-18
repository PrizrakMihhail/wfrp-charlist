import {useEffect,useRef} from 'react'
import {GripVertical} from 'lucide-react'
import {isWorn,type Item} from './gear'

// Keep the other group's slots intact even when equipped and stored items interleave.
export function reorderItems(items:Item[],from:number,to:number,rows?:{bag:number}[]){
  const sameGroup=(i:number)=>isWorn(items[i])===isWorn(items[from])&&rows?.[i].bag===rows?.[from].bag
  if(!items[from]||!items[to]||from===to||!sameGroup(to)) return items
  const indices=items.flatMap((_,i)=>sameGroup(i)?[i]:[])
  const group=indices.map(i=>items[i])

  const [moved]=group.splice(indices.indexOf(from),1)
  group.splice(indices.indexOf(to),0,moved)
  const result=items.slice()
  indices.forEach((index,i)=>{result[index]=group[i]})
  return result
}

export function ItemGrip({name,index,move}:{name:string;index:number;move:(to:number)=>void}){
  const drag=useRef<{pointer:number;track:(y:number)=>void;finish:(commit:boolean)=>void}|undefined>(undefined)
  useEffect(()=>()=>drag.current?.finish(false),[])
  const title='Перетащите или используйте стрелки ↑ ↓ внутри группы'
  return <button type="button" className="item-grip" title={title} aria-label={'Изменить порядок · '+name}
    aria-keyshortcuts="ArrowUp ArrowDown" onTouchStart={e=>e.stopPropagation()}
    onKeyDown={e=>{
      if(e.key==='Escape') drag.current?.finish(false)
      if(drag.current||!['ArrowUp','ArrowDown'].includes(e.key)) return
      e.preventDefault()
      const row=e.currentTarget.closest<HTMLElement>('[data-slot]')!
      const next=e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling
      if(next instanceof HTMLElement&&next.dataset.group===row.dataset.group){
        move(Number(next.dataset.slot))
        next.querySelector<HTMLButtonElement>('.item-grip')?.focus()
      }
    }}
    onPointerDown={e=>{
      if(e.button!==0||!e.isPrimary||drag.current) return
      const grip=e.currentTarget
      const row=grip.closest<HTMLElement>('[data-slot]')!
      const group=Array.from(row.parentElement!.querySelectorAll<HTMLElement>('[data-group="'+row.dataset.group+'"][data-slot]'))
      const start=e.clientY
      let target=row,frame=0
      grip.setPointerCapture(e.pointerId)
      row.classList.add('pack-moving')
      function update(y:number){
        target.classList.remove('pack-before','pack-after')
        target=row
        for(const candidate of group){
          const rect=candidate.getBoundingClientRect()
          if(y>=rect.top) target=candidate
          if(y<rect.bottom) break
        }
        if(y<group[0].getBoundingClientRect().top) target=group[0]
        if(target!==row) target.classList.add(Number(target.dataset.slot)<index?'pack-before':'pack-after')
      }
      let moved=false
      function track(y:number){
        cancelAnimationFrame(frame)
        if(!moved&&Math.abs(y-start)<4) return
        moved=true
        update(y)
        const speed=y<60?-10:y>window.innerHeight-60?10:0
        if(speed) frame=requestAnimationFrame(()=>{
          const before=window.scrollY
          window.scrollBy(0,speed)
          if(window.scrollY!==before) track(y)
        })
      }
      drag.current={pointer:e.pointerId,track,finish(commit){
        cancelAnimationFrame(frame)
        drag.current=undefined
        row.classList.remove('pack-moving')
        target.classList.remove('pack-before','pack-after')
        if(commit&&target!==row) move(Number(target.dataset.slot))
      }}
    }}
    onPointerMove={e=>{if(drag.current?.pointer===e.pointerId) drag.current.track(e.clientY)}}
    onPointerUp={e=>{
      if(drag.current?.pointer!==e.pointerId) return
      drag.current.track(e.clientY)
      drag.current.finish(true)
    }}
    onLostPointerCapture={()=>drag.current?.finish(false)}
    onPointerCancel={()=>drag.current?.finish(false)}>
    <GripVertical size={18}/>
  </button>
}

