import {createContext,useContext} from 'react'
import type {Character} from './model'

export type ContentOptions={legacy:boolean;homebrew:boolean}
export const defaults:ContentOptions={legacy:false,homebrew:false}
export const ContentContext=createContext(defaults)
export const useContent=()=>useContext(ContentContext)
type Preferences=NonNullable<NonNullable<Character['fourth']>['preferences']>
// Only pre-migration characters inherit the former browser-wide preferences.
export function preferencesFor(c?:Character):Preferences{
  if(c?.fourth?.preferences) return c.fourth.preferences
  const result:Preferences={...defaults,sheetView:'classic'}
  if(!c?.fourth) return result
  try {
    if(localStorage.getItem('wfrp4.sheetView')==='main') result.sheetView='main'
    const value=JSON.parse(localStorage.getItem('wfrp4.content')??'{}')
    result.legacy=value?.legacy===true
    result.homebrew=value?.homebrew===true
  } catch { /* Browser storage is optional. */ }
  return result
}
export function withPreferences(c:Character):Character{
  if(!c.fourth||c.fourth.preferences) return c
  return {...c,fourth:{...c.fourth,preferences:preferencesFor(c)}}
}
export function allowed(row:{name:string;book?:string},options:ContentOptions){
  return (options.legacy||!row.name.toLowerCase().includes('(неактуально)'))
    && (options.homebrew||row.book!=='Домашнее правило')
}
