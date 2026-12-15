import { charSchema, type Character, type Edition } from './model'
import { example } from './library'
import { exampleFourth } from './fourth'

const localKey = (edition: Edition) => 'wfrp' + edition + '.local.v1'
export const draftPrefix = (owner: string) => 'wfrp2.pending.' + owner + '.'

export function locals(edition: Edition = 2): Character[] {
  const saved = localStorage.getItem(localKey(edition))
  if (saved !== null) return charSchema.array().parse(JSON.parse(saved))
  const initial = [edition === 4 ? exampleFourth() : example()]
  localStorage.setItem(localKey(edition), JSON.stringify(initial))
  return initial
}

export function changeLocal(previous: Character | undefined, next: Character | null) {
  if (previous && next && !!previous.fourth !== !!next.fourth)
    throw new Error('Нельзя изменить редакцию существующего листа.')
  const edition = (previous ?? next)?.fourth ? 4 : 2
  const list = locals(edition)
  const current = list.find(c => c.id === (previous ?? next)?.id)
  if (current?.updatedAt !== previous?.updatedAt) {
    throw new Error('В другой вкладке лист уже изменился. Обновите страницу, чтобы увидеть его новую версию.')
  }
  const rest = list.filter(c => c !== current)
  const updated = next ? [next, ...rest] : rest
  localStorage.setItem(localKey(edition), JSON.stringify(updated))
  return updated
}

export function recoverDrafts(owner: string, remote: Character[]) {
  const drafts: Character[] = []
  const prefix = draftPrefix(owner)
  for (const key of Object.keys(localStorage).filter(key => key.startsWith(prefix))) {
    const draft = charSchema.parse(JSON.parse(localStorage.getItem(key)!))
    const saved = remote.find(c => c.id === draft.id)
    if (JSON.stringify(saved) === JSON.stringify(draft)) localStorage.removeItem(key)
    else drafts.push(draft)
  }
  return drafts
}
