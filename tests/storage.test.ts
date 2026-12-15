import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { changeLocal, draftPrefix, locals, recoverDrafts } from '../src/storage'
import { createCharacter, charSchema, exportJSON, importJSON } from '../src/model'
import { catalogue } from '../src/library'
import careers from '../src/data/careers.json'
import talents from '../src/data/talents.json'

beforeEach(() => {
  const values: Record<string, string> = {}
  Object.defineProperties(values, {
    getItem: { value: (k: string) => values[k] ?? null },
    setItem: { value: (k: string, v: string) => { values[k] = v } },
    removeItem: { value: (k: string) => { delete values[k] } },
  })
  vi.stubGlobal('localStorage', values)
})
afterEach(() => { vi.unstubAllGlobals() })

it('сохраняет независимые списки и оставляет старое хранилище 2e без изменений', () => {
  const [two] = locals()
  const original = localStorage.getItem('wfrp2.local.v1')
  const [four] = locals(4)
  expect(four.fourth).toBeDefined()
  expect(() => changeLocal(two, four)).toThrow(/редакцию/)
  const copy = importJSON(exportJSON(four))
  changeLocal(undefined, copy)
  changeLocal(four, null)
  expect(locals(4)).toEqual([copy])
  expect(localStorage.getItem('wfrp2.local.v1')).toBe(original)
  changeLocal(two, null)
  expect(locals(2)).toEqual([])
  expect(locals(4)).toEqual([copy])
})

it('создаёт пример только при первом запуске и не возвращает удалённый лист', () => {
  const [sample] = locals()
  expect(sample.skills.length).toBe(6)
  expect(locals()).toEqual([sample])
  changeLocal(sample, null)
  expect(locals()).toEqual([])
})

it('сохраняет правки в другом листе и не заменяет лист устаревшей копией', () => {
  const [first] = locals()
  const second = createCharacter('Анна', 'Человек', 'Стражник')
  changeLocal(undefined, second)
  const edited = { ...first, name: 'Конрад', updatedAt: '2021-01-01T10:00:00.000Z' }
  changeLocal(first, edited)
  changeLocal(second, null)
  expect(() => changeLocal(first, null)).toThrow(/вкладке/)
  expect(() => changeLocal(first, first)).toThrow(/вкладке/)
  expect(locals()).toEqual([edited])
})

it('показывает только черновики владельца, отличающиеся от облачных листов', () => {
  const [sample] = locals()
  const draft = { ...sample, notes: 'Изменения в поезде' }
  const key = draftPrefix('alice') + 'tab.' + sample.id
  localStorage.setItem(key, JSON.stringify(draft))
  expect(recoverDrafts('bob', [])).toEqual([])
  expect(recoverDrafts('alice', [sample])).toEqual([draft])
  expect(importJSON(exportJSON(draft)).id).not.toEqual(sample.id)
  expect(recoverDrafts('alice', [draft])).toEqual([])
  expect(localStorage.getItem(key)).toBeNull()
  expect(locals()).toEqual([sample])
})

it('не создаёт новый лист поверх повреждённого локального хранилища', () => {
  localStorage.setItem('wfrp2.local.v1', '{')
  expect(() => locals()).toThrow()
  expect(localStorage.getItem('wfrp2.local.v1')).toBe('{')
})

it('поддерживает локальные листы в браузере без randomUUID', () => {
  vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) })
  const original = locals()[0]
  const copy = importJSON(exportJSON(original))
  expect(charSchema.parse(copy).id).not.toEqual(original.id)
})

it('справочники не содержат повторов и принимаются моделью', () => {
  const c = locals()[0]
  const skills = catalogue.map(skill => ({ ...skill, level: 1 }))
  const names = [catalogue.map(s => s.name), careers, talents]
  for (const list of names) {
    expect(new Set(list.map(s => s.trim().toLowerCase())).size).toBe(list.length)
  }
  expect(charSchema.safeParse({ ...c, skills, talents: talents.map(name => ({ name, notes: '' })) }).success).toBe(true)
})
