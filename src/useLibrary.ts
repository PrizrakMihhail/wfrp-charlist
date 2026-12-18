import {withPreferences} from './content'
import { useEffect, useRef, useState } from 'react'
import { charSchema, newId, type Character, type Edition } from './model'
import * as cloud from './cloud'
import { changeLocal, locals, recoverDrafts, draftPrefix } from './storage'

export const errorMessage = (e: unknown) =>
  e instanceof Error && e.name === 'Error' ? e.message : 'Не удалось сохранить данные. Проверьте свободное место в браузере.'

type Pending = { sheet: Character; error?: string; key: string }
export function useLibrary() {
  const [account, setAccount] = useState<cloud.Account | null>(null)
  const [owner, setOwner] = useState('')
  const [sheets, setSheets] = useState<Character[]>([])
  const [edition, setEdition] = useState<Edition>(4)
  const [selected, setSelected] = useState('')
  const [busy, setBusy] = useState(true)
  const [warning, setWarning] = useState('')
  const [pending, setPending] = useState<Record<string, Pending>>({})
  const [drafts, setDrafts] = useState<Character[]>([])
  const generation = useRef(0)
  const [tabKey] = useState(newId)

  async function load(user: cloud.Account | null, error = '') {
    const run = ++generation.current
    setBusy(true)
    setAccount(user)
    setOwner('')
    setPending({})
    setSheets([])
    setDrafts([])
    setWarning(error)
    let list: Character[] = []
    let scope = 'local'
    if (user) {
      try {
        list = await cloud.listCharacters(user.id)
        if (generation.current !== run) return
        setOwner(user.id)
        scope = user.id
        try { setDrafts(recoverDrafts(user.id, list)) }
        catch { setWarning('Не удалось проверить черновики в браузере.') }
      } catch (e) {
        if (generation.current !== run) return
        setWarning(errorMessage(e) + ' Открыты локальные персонажи.')
      }
    }
    try {
      const active = localStorage.getItem('wfrp.edition.' + scope) === '2' ? 2 : 4
      setEdition(active)
      if (scope === 'local') list = locals(active)
      setSelected(localStorage.getItem('wfrp' + active + '.selected.' + scope) ?? '')
    } catch { setWarning('Не удалось прочитать данные браузера. Проверьте доступ к локальному хранилищу.') }
    setSheets(list)
    setBusy(false)
  }

  useEffect(() => {
    const run = generation.current
    cloud.getAccount().then(user => {
      if (run === generation.current) void load(user)
    }, e => {
      if (run === generation.current) void load(null, errorMessage(e))
    })
    let lastId: string | null | undefined
    const unsubscribe = cloud.watchAccount(user => {
      if (lastId === user?.id && lastId !== undefined) return
      lastId = user?.id ?? null
      void load(user)
    })
    return () => { generation.current++; unsubscribe() }
  }, [])

  function select(id: string, active: Edition = edition) {
    setEdition(active)
    setSelected(id)
    try {
      localStorage.setItem('wfrp.edition.' + (owner || 'local'), String(active))
      localStorage.setItem('wfrp' + active + '.selected.' + (owner || 'local'), id)
    } catch { /* Optional preference */ }
  }

  function switchEdition(active: Edition) {
    if (!owner) setSheets(locals(active))
    select(localStorage.getItem('wfrp' + active + '.selected.' + (owner || 'local')) ?? '', active)
  }

  function send(sheet: Character) {
    const run = generation.current
    const key = draftPrefix(owner) + tabKey + '.' + sheet.id
    try { localStorage.setItem(key, JSON.stringify(sheet)) }
    catch { setWarning('Локальный черновик недоступен. Дождитесь сохранения в облаке.') }
    setPending(prev => ({ ...prev, [sheet.id]: { sheet, key } }))
    cloud.saveCharacter(sheet, owner).then(() => {
      try {
        if (localStorage.getItem(key) === JSON.stringify(sheet)) localStorage.removeItem(key)
      } catch { /* The remote copy is safe */ }
      if (run !== generation.current) return
      setPending(prev => {
        if (prev[sheet.id]?.sheet !== sheet) return prev
        const rest = { ...prev }
        delete rest[sheet.id]
        return rest
      })
    }, e => {
      if (run !== generation.current) return
      setPending(prev => prev[sheet.id]?.sheet === sheet
        ? { ...prev, [sheet.id]: { sheet, key, error: errorMessage(e) } } : prev)
    })
  }

  function save(input: Character) {
    const result = charSchema.safeParse({ ...withPreferences(input), updatedAt: new Date().toISOString() })
    if (!result.success) throw new Error('Проверьте значения полей. Размер листа ограничен 1 МиБ, каждый список — 500 записями.')
    const sheet = result.data
    if (owner) {
      send(sheet)
      setSheets(prev => [sheet, ...prev.filter(c => c.id !== sheet.id)])
    } else {
      setSheets(changeLocal(sheets.find(c => c.id === sheet.id), sheet))
    }
    select(sheet.id, sheet.fourth ? 4 : 2)
  }

  async function remove(sheet: Character) {
    const run = generation.current
    if (owner) await cloud.deleteCharacter(sheet.id, owner)
    if (run !== generation.current) return
    if (owner) setSheets(prev => prev.filter(c => c.id !== sheet.id))
    else setSheets(changeLocal(sheet, null))
    setSelected(id => id === sheet.id ? '' : id)
  }

  function dismissDraft(sheet: Character) {
    const prefix = draftPrefix(owner)
    for (const key of Object.keys(localStorage).filter(k => k.startsWith(prefix))) {
      if (localStorage.getItem(key) === JSON.stringify(sheet)) localStorage.removeItem(key)
    }
    setDrafts(drafts.filter(d => d !== sheet))
  }
  function reload() {
    try {
      for (const { key, sheet, error } of Object.values(pending)) {
        if (!error) return
        localStorage.setItem(key, JSON.stringify(sheet))
      }
    } catch {
      setWarning('Не удалось сохранить черновик. Скачайте лист как JSON перед перезагрузкой.')
      return
    }
    void load(account)
  }
  const roster = sheets.filter(c => !!c.fourth === (edition === 4))
  const current = roster.find(c => c.id === selected) ?? roster[0]
  return { current, owner, account, sheets: roster, select, edition, switchEdition, busy, warning, save, remove, retry: send,
    pending: Object.values(pending), drafts, dismissDraft, reload }
}
