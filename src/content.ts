import {createContext,useContext} from 'react'

export type ContentOptions={legacy:boolean;homebrew:boolean}
export const defaults:ContentOptions={legacy:false,homebrew:false}
export const ContentContext=createContext(defaults)
export const useContent=()=>useContext(ContentContext)
export const contentKey='wfrp4.content'
export function readContent():ContentOptions{
  try {
    const value=JSON.parse(localStorage.getItem(contentKey)??'{}')
    return {legacy:value.legacy===true,homebrew:value.homebrew===true}
  } catch {return defaults}
}
export function allowed(row:{name:string;book?:string},options:ContentOptions){
  return (options.legacy||!row.name.toLowerCase().includes('(неактуально)'))
    && (options.homebrew||row.book!=='Домашнее правило')
}
