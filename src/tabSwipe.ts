import { useRef, type TouchEvent } from 'react'

type Point = { x:number; y:number; time:number }

export function swipeStep(start:Point,end:Point){
  const dx=end.x-start.x
  if(end.time-start.time>750 || Math.abs(dx)<60 || Math.abs(dx)<2*Math.abs(end.y-start.y)) return 0
  return dx<0?1:-1
}

export function useTabSwipe(move:(step:number)=>void){
  const origin=useRef<Point|null>(null)
  function cancel(){ origin.current=null }
  function onTouchStart(e:TouchEvent<HTMLElement>){
    cancel()
    if(e.touches.length!==1 || window.innerWidth>1024 || !(e.target instanceof Element)) return
    const finger=e.touches[0]
    if(finger.clientX<24 || finger.clientX>window.innerWidth-24) return
    if(e.target.closest('dialog,input,textarea,select,label,[contenteditable],.popup') || document.querySelector('dialog[open]')) return
    for(let el:Element|null=e.target;el&&el!==e.currentTarget;el=el.parentElement){
      if(el.scrollWidth>el.clientWidth+1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return
    }
    origin.current={x:finger.clientX,y:finger.clientY,time:e.timeStamp}
  }
  function onTouchMove(e:TouchEvent<HTMLElement>){
    const start=origin.current
    if(!start) return
    const finger=e.touches[0]
    if(e.touches.length!==1 || (Math.abs(finger.clientY-start.y)>14 &&
      Math.abs(finger.clientY-start.y)>Math.abs(finger.clientX-start.x))) cancel()
  }
  function onTouchEnd(e:TouchEvent<HTMLElement>){
    const start=origin.current
    cancel()
    if(!start || e.touches.length || e.changedTouches.length!==1 || document.querySelector('dialog[open]') || window.getSelection()?.type==='Range') return
    const finger=e.changedTouches[0]
    const step=swipeStep(start,{x:finger.clientX,y:finger.clientY,time:e.timeStamp})
    if(step) move(step)
  }
  return {onTouchStart,onTouchMove,onTouchEnd,onTouchCancel:cancel}
}
