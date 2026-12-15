import { createClient, type Session, type PostgrestError } from '@supabase/supabase-js'
import { charSchema, type Character } from './model'

// Public browser configuration from Path to Glory Campaign Ledger's dist/config.js.
const client = createClient(
  'https://varkdceqhysftvqkcohw.supabase.co',
  'sb_publishable_gazRX3VCbCKOQXJgV6c56w_jZu-jnKd',
  { auth: { flowType: 'pkce', storageKey: 'wfrp-2e.auth', detectSessionInUrl: true } },
)
const table = 'wfrp_characters'
export type Account = { id: string; email: string; name: string }

function accountFrom(session: Session | null): Account | null {
  if (!session) return null
  const { id, email = '', user_metadata } = session.user
  const name = user_metadata?.full_name || user_metadata?.name
  return { id, email, name: typeof name === 'string' ? name : email }
}

export async function getAccount(): Promise<Account | null> {
  const { error: authError } = await client.auth.initialize()
  // Supabase consumes a valid PKCE code. A remaining code means this browser
  // lacked the verifier, e.g. after opening the return link on another device.
  const url = new URL(window.location.href)
  if (authError || url.searchParams.has('code')) {
    url.search = ''
    url.hash = ''
    window.history.replaceState(window.history.state, '', url.href)
    throw new Error('Вход через Google не завершён. Попробуйте войти снова.')
  }
  const { data, error } = await client.auth.getSession()
  if (error) throw new Error('Не удалось восстановить сеанс. Войдите заново.')
  return accountFrom(data.session)
}

export function watchAccount(fn: (account: Account | null) => void): () => void {
  let lastId: string | null | undefined
  const { data } = client.auth.onAuthStateChange((event, session) => {
    const id = session?.user.id ?? null
    const changed = id !== lastId
    lastId = id
    // getAccount handles startup. Refreshes on tab focus must not reload the open sheet.
    if (event !== 'INITIAL_SESSION' && (changed || event === 'USER_UPDATED')) {
      fn(accountFrom(session))
    }
  })
  return () => data.subscription.unsubscribe()
}

export async function signIn(): Promise<void> {
  const redirect = new URL(window.location.href)
  redirect.pathname = redirect.pathname.replace(/\/index\.html$/, '/')
  redirect.search = ''
  redirect.hash = ''
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: redirect.href },
  })
  if (error) throw new Error('Не удалось открыть вход через Google.')
}

export async function signOut(): Promise<void> {
  const { error } = await client.auth.signOut({ scope: 'local' })
  if (error) throw new Error('Сервер не подтвердил завершение сеанса. Проверьте подключение.')
}

export class CloudConflictError extends Error {
  constructor() {
    super('В облаке лист изменён или удалён. Экспортируйте свои правки и обновите список.')
  }
}

function checkResult(error: PostgrestError | null) {
  if (!error) return
  if (error.code === '23505' || error.code === 'PGRST116') throw new CloudConflictError()
  if (error.code === 'PGRST205' || error.code === '42P01') {
    throw new Error('В Supabase ещё не создана таблица wfrp_characters.')
  }
  if (error.code === '42501' || error.code === 'PGRST301') {
    throw new Error('Нет доступа к листам в облаке. Войдите заново.')
  }
  throw new Error('Облако недоступно. Проверьте подключение и повторите попытку.', { cause: error })
}

function readSheet(value: unknown): Character {
  const result = charSchema.safeParse(value)
  if (!result.success) throw new Error('Формат листа не поддерживается. Проверьте данные персонажа.')
  return result.data
}

// Serialize reads and edits. The database, not the device clock, advances the
// revision on each successful write. Only a complete read replaces the baseline.
const revisions = new Map<string, Map<string, string>>()
let pending = Promise.resolve()
function enqueue<T>(expectedOwnerId: string | undefined, operation: (owner: string) => Promise<T>) {
  const result = pending.then(async () => {
    const account = await getAccount()
    if (!account || (expectedOwnerId !== undefined && account.id !== expectedOwnerId)) {
      throw new Error('Сеанс изменился. Откройте кабинет заново.')
    }
    return operation(account.id)
  })
  pending = result.then(() => undefined, () => undefined)
  return result
}

export function listCharacters(expectedOwnerId?: string): Promise<Character[]> {
  return enqueue(expectedOwnerId, async owner => {
    const versions = new Map<string, string>()
    const characters: Character[] = []
    let cursor = ''
    do {
      const request = client.from(table).select('id, sheet, revision')
        .eq('owner_id', owner).order('id').limit(100)
      if (cursor) request.gt('id', cursor)
      const { data, error } = await request
      checkResult(error)
      for (const row of data ?? []) {
        characters.push(readSheet(row.sheet))
        versions.set(row.id, row.revision)
        cursor = row.id
      }
      if (!data || data.length < 100) break
    } while (cursor)
    revisions.set(owner, versions)
    return characters.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
  })
}

export async function saveCharacter(character: Character, expectedOwnerId?: string): Promise<void> {
  const sheet = readSheet(character)
  const id = sheet.id.toLowerCase()
  return enqueue(expectedOwnerId, async owner => {
    const versions = revisions.get(owner) ?? new Map<string, string>()
    const revision = versions.get(id)
    const request = revision
      ? client.from(table).update({ sheet }).match({ owner_id: owner, id, revision })
      : client.from(table).insert({ owner_id: owner, id, sheet })
    const { data, error } = await request.select('revision').maybeSingle()
    checkResult(error)
    if (!data) throw new CloudConflictError()
    versions.set(id, data.revision)
    revisions.set(owner, versions)
  })
}

export function deleteCharacter(characterId: string, expectedOwnerId?: string): Promise<void> {
  const id = characterId.toLowerCase()
  return enqueue(expectedOwnerId, async owner => {
    const versions = revisions.get(owner)
    const revision = versions?.get(id)
    if (!revision) throw new CloudConflictError()
    const { data, error } = await client.from(table).delete().match({ owner_id: owner, id, revision })
      .select('id').maybeSingle()
    checkResult(error)
    if (!data) throw new CloudConflictError()
    versions?.delete(id)
  })
}
