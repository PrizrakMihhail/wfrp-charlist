import {expect,it,vi} from 'vitest'
import {preferencesFor,withPreferences} from '../src/content'
import {exportJSON,importJSON} from '../src/model'
import {example,exampleFourth} from './fixtures'

it('переносит прежние настройки только в листы 4e без собственных значений',()=>{
  const old=exampleFourth()
  delete old.fourth!.preferences
  const fresh=exampleFourth()
  const second=example()
  const before={sheetView:'main',legacy:true,homebrew:true}
  const standard={sheetView:'classic',legacy:false,homebrew:false}
  vi.stubGlobal('localStorage',{getItem:(key:string)=>key==='wfrp4.sheetView'?'main':JSON.stringify(before)})
  try {
    expect(preferencesFor(old)).toEqual(before)
    expect(preferencesFor(fresh)).toEqual(standard)
    expect(withPreferences(second)).toBe(second)
    const saved=importJSON(exportJSON(withPreferences(old)))
    expect(old.fourth!.preferences).toBeUndefined()
    vi.stubGlobal('localStorage',{getItem:()=>null})
    expect(preferencesFor(saved)).toEqual(before)
    expect(preferencesFor(old)).toEqual(standard)
  } finally {vi.unstubAllGlobals()}
})

it('сохраняет независимые настройки персонажей в JSON',()=>{
  const a=exampleFourth(), b=exampleFourth()
  a.fourth!.preferences={sheetView:'main',legacy:true,homebrew:false}
  b.fourth!.preferences={sheetView:'classic',legacy:false,homebrew:true}
  for(const sheet of [a,b]){
    expect(preferencesFor(importJSON(exportJSON(sheet)))).toEqual(sheet.fourth!.preferences)
  }
})
