import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCharacter } from '../src/model'
import { exampleFourth } from '../src/fourth'

const createClient = vi.hoisted(() => vi.fn())
vi.mock('@supabase/supabase-js', () => ({ createClient }))

// Use the SDK's own query builder to check the HTTP requests that would be sent.
// Both authentication and transport are stubs. No token, project or server is needed.
const sdk = await vi.importActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js')
const http = vi.fn<typeof fetch>()
const api = sdk.createClient('https://test.invalid', 'test', {
  accessToken: async () => 'test',
  global: { fetch: http },
  db: { retry: false },
})
const auth = {
  initialize: vi.fn(), getSession: vi.fn(), onAuthStateChange: vi.fn(),
  signInWithOAuth: vi.fn(), signOut: vi.fn(),
}
const owner = crypto.randomUUID()
const other = crypto.randomUUID()
const redirectTo = 'https://example.org/wfrp-charlist/'
const session = (id: string) => ({
  user: { id, email: 'player@example.org', user_metadata: { full_name: 'Клара' } },
})
const account = (id: string) => ({ id, email: 'player@example.org', name: 'Клара' })
const player = () => createCharacter('Клара', 'Человек', 'Студент')
let cloud: typeof import('../src/cloud')

beforeEach(async () => {
  vi.resetModules()
  vi.resetAllMocks()
  vi.stubGlobal('fetch', http)
  vi.stubGlobal('window', {
    location: { href: redirectTo },
    history: { state: null, replaceState: vi.fn() },
  })
  createClient.mockReturnValue({ auth, from: api.from.bind(api) })
  auth.initialize.mockResolvedValue({ error: null })
  auth.getSession.mockResolvedValue({ data: { session: session(owner) } })
  cloud = await import('../src/cloud')
})
afterEach(() => { vi.unstubAllGlobals() })

function respond(data: unknown, status = 200) {
  http.mockResolvedValueOnce(Response.json(data, { status }))
}

function request(index: number) {
  const [input, init] = http.mock.calls[index]
  const url = new URL(String(input))
  expect(url.origin + url.pathname).toBe('https://test.invalid/rest/v1/wfrp_characters')
  return {
    method: init?.method,
    params: Object.fromEntries(url.searchParams),
    body: init?.body ? JSON.parse(String(init.body)) : undefined,
  }
}

describe('Google OAuth и сеанс кабинета', () => {
  it('использует проект Ledger, собственный ключ сеанса и чистый адрес возврата', async () => {
    expect(createClient).toHaveBeenCalledWith(
      'https://varkdceqhysftvqkcohw.supabase.co', expect.stringMatching(/^sb_publishable_/),
      { auth: { flowType: 'pkce', storageKey: 'wfrp-2e.auth', detectSessionInUrl: true } },
    )
    window.location.href = redirectTo + 'index.html?code=old#private'
    auth.signInWithOAuth.mockResolvedValue({ error: null })
    auth.signOut.mockResolvedValue({ error: null })
    await cloud.signIn()
    expect(auth.signInWithOAuth).toHaveBeenCalledWith({ provider: 'google', options: { redirectTo } })
    await cloud.signOut()
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('удаляет необработанный код PKCE и прерывает вход до чтения сеанса', async () => {
    window.location.href = redirectTo + '?code=unused'
    await expect(cloud.getAccount()).rejects.toThrow(/Google/)
    expect(window.history.replaceState).toHaveBeenCalledWith(null, '', redirectTo)
    expect(auth.getSession).not.toHaveBeenCalled()
  })

  it('передаёт ошибки входа и выхода, не выдавая их за успех', async () => {
    auth.signInWithOAuth.mockResolvedValue({ error: new Error() })
    auth.signOut.mockResolvedValue({ error: new Error() })
    await expect(cloud.signIn()).rejects.toThrow(/Google/)
    await expect(cloud.signOut()).rejects.toThrow(/сеанса/)
  })

  it('различает ошибку OAuth, потерю сеанса и отсутствие авторизации', async () => {
    auth.initialize.mockResolvedValueOnce({ error: new Error() })
    await expect(cloud.getAccount()).rejects.toThrow(/Google/)
    auth.getSession.mockResolvedValueOnce({ error: new Error() })
    await expect(cloud.getAccount()).rejects.toThrow(/сеанс/)
    auth.getSession.mockResolvedValueOnce({ data: { session: null } })
    await expect(cloud.getAccount()).resolves.toBeNull()
    await expect(cloud.getAccount()).resolves.toEqual(account(owner))
  })

  it('сообщает о смене пользователя и выходе, пропуская повторы и обновление токена', () => {
    const unsubscribe = vi.fn()
    auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe } } })
    const changed = vi.fn()
    const stop = cloud.watchAccount(changed)
    const emit = auth.onAuthStateChange.mock.calls[0][0]
    emit('INITIAL_SESSION', session(owner))
    emit('TOKEN_REFRESHED', session(owner))
    emit('SIGNED_IN', session(owner))
    emit('SIGNED_IN', session(other))
    emit('USER_UPDATED', session(other))
    emit('SIGNED_OUT', null)
    expect(changed.mock.calls).toEqual([[account(other)], [account(other)], [null]])
    stop()
    expect(unsubscribe).toHaveBeenCalledOnce()
  })

  it('проверяет владельца перед каждой операцией в очереди', async () => {
    const sheet = player()
    auth.getSession.mockResolvedValueOnce({ data: { session: session(owner) } })
      .mockResolvedValue({ data: { session: session(other) } })
    respond([{ revision: 'v1' }])
    const first = cloud.saveCharacter(sheet, owner)
    const second = cloud.saveCharacter(sheet, owner)
    await Promise.all([first, expect(second).rejects.toThrow(/Сеанс/)])
    await expect(cloud.deleteCharacter(sheet.id, owner)).rejects.toThrow(/Сеанс/)
    auth.getSession.mockResolvedValueOnce({ data: { session: null } })
    await expect(cloud.listCharacters(owner)).rejects.toThrow(/Сеанс/)
    expect(http).toHaveBeenCalledOnce()
  })
})

describe('Листы и контроль версий', () => {
  it('создаёт, последовательно обновляет и удаляет с последней версией сервера', async () => {
    const sheet = player()
    const id = sheet.id
    respond([{ revision: 'v1' }], 201)
    respond([{ revision: 'v2' }])
    respond([{ id }])
    const initial = cloud.saveCharacter(sheet, owner)
    sheet.notes = 'Правка сразу после создания'
    const edit = cloud.saveCharacter(sheet, owner)
    await Promise.all([initial, edit, cloud.deleteCharacter(id, owner)])
    expect(request(0)).toMatchObject({
      method: 'POST', body: { owner_id: owner, id, sheet: { ...sheet, notes: '' } },
    })
    const filters = { owner_id: 'eq.' + owner, id: 'eq.' + id }
    expect(request(1)).toMatchObject({
      method: 'PATCH', params: { ...filters, revision: 'eq.v1' }, body: { sheet },
    })
    expect(request(2)).toMatchObject({ method: 'DELETE', params: { ...filters, revision: 'eq.v2' } })
    await expect(cloud.deleteCharacter(id, owner)).rejects.toBeInstanceOf(cloud.CloudConflictError)
    expect(http).toHaveBeenCalledTimes(3)
  })

  it('в одном сеансе получает старые листы и листы четвёртой редакции', async () => {
    const sheets = [player(), exampleFourth()]
    respond(sheets.map(sheet => ({ id: sheet.id, sheet, revision: 'v1' })))
    expect(await cloud.listCharacters(owner)).toEqual(expect.arrayContaining(sheets))
  })

  it('читает страницы только владельца и возвращает последние изменения первыми', async () => {
    const rows = Array.from({ length: 101 }, () => {
      const sheet = { ...player(), updatedAt: '2021-01-01T00:00:00.000Z' }
      return { id: sheet.id, sheet, revision: 'v1' }
    }).sort((a, b) => a.id.localeCompare(b.id))
    rows[100].sheet.updatedAt = '2022-01-01T00:00:00.000Z'
    respond(rows.slice(0, 100))
    respond(rows.slice(100))
    const all = await cloud.listCharacters(owner)
    expect(all).toHaveLength(101)
    expect(all[0]).toEqual(rows[100].sheet)
    const params = { owner_id: 'eq.' + owner, order: 'id.asc', limit: '100' }
    expect(request(0)).toMatchObject({ method: 'GET', params })
    expect(request(1)).toMatchObject({ params: { ...params, id: 'gt.' + rows[99].id } })
  })

  it('не переносит версии листа с одинаковым ID между аккаунтами', async () => {
    const sheet = player()
    respond([{ revision: 'private' }])
    await cloud.saveCharacter(sheet, owner)
    auth.getSession.mockResolvedValue({ data: { session: session(other) } })
    await expect(cloud.deleteCharacter(sheet.id, other)).rejects.toBeInstanceOf(cloud.CloudConflictError)
    respond([{ revision: 'other' }])
    await cloud.saveCharacter(sheet, other)
    expect(request(1)).toMatchObject({ method: 'POST', body: { owner_id: other } })
  })

  it('распознаёт дубликат и устаревшие правки, не перезаписывая данные без версии', async () => {
    const sheet = player()
    respond({ code: '23505', message: 'duplicate' }, 409)
    await expect(cloud.saveCharacter(sheet, owner)).rejects.toBeInstanceOf(cloud.CloudConflictError)
    respond([{ id: sheet.id, revision: 'v2', sheet }])
    await cloud.listCharacters(owner)
    respond([])
    await expect(cloud.saveCharacter(sheet, owner)).rejects.toBeInstanceOf(cloud.CloudConflictError)
    respond([])
    await expect(cloud.deleteCharacter(sheet.id, owner)).rejects.toBeInstanceOf(cloud.CloudConflictError)
    expect(request(2)).toMatchObject({ method: 'PATCH', params: { revision: 'eq.v2' } })
    expect(request(3)).toMatchObject({ method: 'DELETE', params: { revision: 'eq.v2' } })
    expect(http).toHaveBeenCalledTimes(4)
  })

  it('отклоняет сломанные листы и сохраняет версии последней полной загрузки', async () => {
    const sheet = player()
    const id = sheet.id
    respond([{ id, sheet, revision: 'v1' }])
    await cloud.listCharacters(owner)
    const invalid = { ...sheet, wounds: -1 }
    respond([{ id, sheet, revision: 'v2' }, { sheet: invalid }])
    await expect(cloud.listCharacters(owner)).rejects.toThrow(/Формат/)
    await expect(cloud.saveCharacter(invalid, owner)).rejects.toThrow(/Формат/)
    respond({ code: '42P01', message: 'missing table' }, 404)
    await expect(cloud.saveCharacter(sheet, owner)).rejects.toThrow(/таблица/)
    expect(request(2)).toMatchObject({ params: { revision: 'eq.v1' } })
  })
})
