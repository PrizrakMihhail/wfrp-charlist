import { expect,it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MagicCard, magicInfo, spellThreshold } from '../src/MagicList'
import { exampleFourth } from '../src/fourth'
import { exportJSON, importJSON } from '../src/model'
import magic from '../src/data/4e/magic.json'

it('для каждой записи магии есть локальное описание и верный тип порога',()=>{
  expect(magic).toHaveLength(606)
  for(const t of magic){
    const entry={name:t.name,magicKey:t.source+'/'+t.id,casting:t.casting??0,notes:''}
    const info=magicInfo(entry)!
    expect(info.name).toBe(t.name)
    expect(info.description.trim().length).toBeGreaterThan(0)
    expect(info.description).not.toMatch(/<[^>]+>/)
    expect(spellThreshold(entry,true)).toBe(t.source==='rune'?'Требуется УУ':t.casting===null?'':'Порог')
  }
})

it('различает версии и сохраняет привязку в JSON',()=>{
  const entry={name:'Почесуха',casting:4,notes:'Заметка'}
  expect(magicInfo(entry)).toBeUndefined()
  const c=exampleFourth()
  c.spells=[{...entry,magicKey:'spell/362'}]
  expect(magicInfo(importJSON(exportJSON(c)).spells[0])?.book).toBe('Племена и бедствия')
  expect(magicInfo({name:'Консервация',casting:0,notes:''})?.group).toBe('Простейшие заклинания')
})

it('карточка разделяет заметки и параметры, для 2e использует только данные игрока',()=>{
  const entry={name:'Альманах',casting:4,notes:'Личная заметка'}
  const card=(fourth:boolean)=>renderToStaticMarkup(<MagicCard entry={entry} fourth={fourth} close={()=>{}}/>)
  expect(card(true)).toContain('Длительность')
  expect(card(true)).toContain('Личная заметка')
  expect(card(false)).not.toContain('Длительность')
  expect(card(false)).toContain('Число сотворения')
})
