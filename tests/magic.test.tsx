import { expect,it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MagicCard, magicInfo, spellThreshold, castingValue, spellCatalogue, isSpell } from '../src/MagicList'
import { filterSpells } from '../src/Spellbook'
import { Entries } from '../src/Details'
import { PlayerSheet } from '../src/Player'
import { ClassicSheet } from '../src/ClassicSheet'
import { example, exampleFourth } from './fixtures'
import { exportJSON, importJSON } from '../src/model'
import magic from '../src/data/4e/magic.json'

const almanac={name:'Альманах',magicKey:'spell/176',casting:4,notes:'Подарок наставника'}

it('книга включает все заклинания из 26 групп, отдельно от молитв и рун',()=>{
  expect(spellCatalogue).toHaveLength(413)
  expect(new Set(spellCatalogue.map(t=>t.group)).size).toBe(26)
  const c=exampleFourth()
  c.spells=magic.map(t=>({name:t.name,magicKey:t.source+'/'+t.id,casting:t.casting??0,notes:''}))
  expect(c.spells.filter(isSpell)).toHaveLength(413)
  for(const entry of c.spells.filter(e=>!isSpell(e))){
    expect(castingValue({...entry,grimoire:true})).toBe(entry.casting)
  }
})

it('ищет по эффекту, английскому названию и заметкам и сортирует по итоговому порогу',()=>{
  const rows=[{entry:{...almanac,grimoire:true}},{entry:{name:'Тест',casting:5,notes:''}}]
  const info=magicInfo(almanac)!
  for(const term of ['Almanac','ПОДАРОК',info.description.slice(0,40)]){
    expect(filterSpells(rows,term,info.group,info.book,'name')).toEqual([rows[0]])
  }
  expect(filterSpells(rows,'','Другая школа','','name')).toEqual([])
  expect(filterSpells(rows,'','','','casting')).toEqual([rows[1],rows[0]])
})

it('сохраняет базовый порог и избранное, удваивает порог только при чтении из гримуара',()=>{
  const c=exampleFourth()
  expect(castingValue(almanac)).toBe(4)
  c.spells=[{...almanac,grimoire:true,favorite:true}]
  const saved=importJSON(exportJSON(c))
  expect(saved.spells).toEqual(c.spells)
  expect(castingValue(saved.spells[0])).toBe(8)
  expect(castingValue({...saved.spells[0],grimoire:false})).toBe(4)
  const props={c:saved,save:()=>{},roll:()=>{}}
  const html=renderToStaticMarkup(<Entries {...props} list="spells"/>)
  expect(html).toContain('Порог 8')
  expect(html).toContain('Избранное · Альманах')
  expect(renderToStaticMarkup(<ClassicSheet {...props}/>)).toMatch(/Альманах · Гримуар<\/button><\/td><td>8<\/td>/)
  expect(renderToStaticMarkup(<PlayerSheet {...props}/>)).toContain('Альманах · Гримуар · Порог 8')
  expect(renderToStaticMarkup(<Entries {...props} c={example()} list="spells"/>)).not.toContain('Книга заклинаний')
})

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
