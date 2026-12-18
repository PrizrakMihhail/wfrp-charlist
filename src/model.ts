import {active,initialValue,ranks} from './talentEffects'
import { calculateLoad } from './load'
import { z } from 'zod'
import races from './data/races.json'
import profiles from './data/4e/profiles.json'
import peoples from './data/4e/peoples.json'

export type Edition = 2 | 4
export const ogrePortrait = 8
export const fourthKeys = ['ws', 'bs', 's', 't', 'i', 'ag', 'dex', 'int', 'wp', 'fel'] as const
export type Attribute = typeof fourthKeys[number]

export const statKeys = ['ws', 'bs', 's', 't', 'ag', 'int', 'wp', 'fel'] as const
export type StatKey = typeof statKeys[number]
export const MAX_FILE_BYTES = 1024 * 1024

const version = 1
const stat = z.enum(fourthKeys)
const location = z.enum(['head', 'body', 'leftArm', 'rightArm', 'leftLeg', 'rightLeg'])
const count = z.int().min(0).max(999)
const amount = z.int().min(0).max(999999)
// NUL and unpaired surrogates cannot be stored in PostgreSQL jsonb.
const text = z.string().regex(/^[^\u0000\uD800-\uDFFF]*$/u)
const label = text.max(120)
const notes = text.max(20000)

const attribute = z.strictObject({ base: count, advances: count })
const fourthSchema = z.strictObject({
  preferences: z.strictObject({
    sheetView:z.enum(['classic','main']), legacy:z.boolean(), homebrew:z.boolean(),
  }).optional(),
  autoTalents: z.boolean().optional(),
  resilience: count, resolve: count, advantage: count, corruption: count,
  levelId: count, motivation: label, sign: label,
  shortGoal: notes, longGoal: notes, party: notes, effects: notes,
  woundAdjustment: z.int().min(-999).max(999),
})

const skillSchema = z.strictObject({
  name: label,
  stat,
  basic: z.boolean(),
  level: count,
})
export type Skill = z.infer<typeof skillSchema>

const byteSize = (value: string) => new TextEncoder().encode(value).length
const serialize = (character: { fourth?: unknown }) =>
  JSON.stringify({ format: character.fourth ? 'wfrp-4e' : 'wfrp-2e', version, character })

const characterFields = z.strictObject({
  id: z.uuid(),
  updatedAt: z.iso.datetime({ offset: true }),
  name: label.regex(/\S/),
  race: label,
  customRace: z.boolean().optional(),
  career: label,
  portrait: z.int().min(0).max(ogrePortrait),
  age: label,
  gender: label.optional(),
  personal: z.strictObject({
    height: label, build: label, hair: label, eyes: label, hand: label,
    marks: notes, faith: notes, family: notes, personality: notes, fears: notes,
    path: notes, team: notes, teamShort: notes, teamLong: notes, psyche: notes,
  }).optional(),
  origin: label,
  appearance: notes,
  history: notes,
  notes,
  fourth: fourthSchema.optional(),
  stats: z.strictObject({
    ws: attribute, bs: attribute, s: attribute, t: attribute, ag: attribute,
    int: attribute, wp: attribute, fel: attribute, i: attribute.optional(), dex: attribute.optional(),
  }),
  attacks: count,
  movement: count,
  magic: count,
  insanity: count,
  wounds: count,
  maxWounds: count,
  fortune: count,
  fate: count,
  xp: amount,
  spentXP: amount,
  xpLog: z.array(z.strictObject({
    kind: z.enum(['income','expense','advance','bonus']),
    date: z.iso.date(), amount, comment: notes, title: label.max(500),
    transition: z.strictObject({from:count,to:count}).optional(),
    levelId: count.optional(),
    source: z.enum(['start','career','outside','training','bonus','transition']).optional(),
    standardCost: amount.optional(),
  })).optional(),
  skills: z.array(skillSchema).max(500),
  talents: z.array(z.strictObject({ name: label, notes, rank: count.optional(), active: z.boolean().optional(), trait: z.boolean().optional() })).max(500),
  items: z.array(z.strictObject({
    name: label, quantity: amount, weight: z.number().min(0).max(999999), notes,
    type: label.optional(), price: label.optional(), features: notes.optional(),
    category: z.enum(['other','armour','melee','ranged','ammo']).optional(),
    zones: z.array(location).optional(), ap: count.optional(), equipped: z.boolean().optional(),
    capacity: amount.optional(), bagId: label.optional(), packedIn: label.optional(), fixedWeight:z.boolean().optional(),
    broken: z.boolean().optional(), wear: z.partialRecord(location, count).optional(),
    ammoId: label.optional(), ammoRef: label.optional(),
    hand: label.optional(), skill: label.optional(), damage: label.optional(), reach: label.optional(),
  })).max(500),
  spells: z.array(z.strictObject({
    name: label, casting: count, notes, magicKey: label.optional(),
    grimoire: z.boolean().optional(), favorite: z.boolean().optional(),
  })).max(500),
  coinBag: label.optional(),
  countCoinWeight: z.boolean().optional(),
  silverPerGold: z.int().min(1).max(999999).optional(),
  copperPerSilver: z.int().min(1).max(999999).optional(),
  coinsPerWeight: z.int().min(1).max(999999).optional(),
  gold: amount,
  silver: amount,
  copper: amount,
  armour: z.record(location, count),
})
export type Character = z.infer<typeof characterFields>
export const charSchema = characterFields.refine(c => c.fourth
  ? !!c.stats.i && !!c.stats.dex
  : !c.stats.i && !c.stats.dex && c.skills.every(s => s.stat !== 'i' && s.stat !== 'dex' && s.level <= 3)
    && c.talents.every(t => t.rank === undefined && t.trait === undefined && t.active === undefined),
  { message: 'Характеристики или навыки не соответствуют редакции.' })
  .refine(c => !c.fourth || c.fourth.resolve <= resourceLimits(c).resolve, { message: 'Решимость превышает максимум.' })
  .refine(c => c.wounds <= c.maxWounds, { path: ['wounds'], message: 'Здоровье выше максимума.' })
  .refine(c => c.fortune <= resourceLimits(c).fortune, { path: ['fortune'], message: 'Удача превышает максимум.' })
  .refine(c => c.spentXP <= c.xp, { path: ['spentXP'], message: 'Потрачено больше опыта, чем получено.' })
  .refine(c => !c.xpLog || (c.xpLog.reduce((n,e) => n + (e.kind === 'income' ? e.amount : 0),0) === c.xp
    && c.xpLog.reduce((n,e) => n + (e.kind === 'income' ? 0 : e.amount),0) === c.spentXP
    && c.xpLog.every(e => e.kind !== 'bonus' || !e.amount)), { message: 'Итоги опыта не совпадают с журналом.' })
  .refine(c => byteSize(serialize(c)) <= MAX_FILE_BYTES, { message: 'Лист персонажа больше 1 МиБ.' })

function mapStats<T>(value: (key: StatKey) => T): Record<StatKey, T> {
  return Object.fromEntries(statKeys.map(key => [key, value(key)])) as Record<StatKey, T>
}

export function newId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  // Browsers restrict randomUUID() to secure contexts. Local sheets can also
  // be opened via HTTP on a development LAN. Set the UUID v4 version and variant.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  return Array.from(bytes, (n, i) =>
    ([4, 6, 8, 10].includes(i) ? '-' : '') + n.toString(16).padStart(2, '0')).join('')
}

function identity() {
  return { id: newId(), updatedAt: new Date().toISOString() }
}

const d10 = () => Math.floor(Math.random() * 10) + 1

export function createCharacter(name: string, race: string, career: string): Character {
  const profile = races.find(entry => entry.name === race)
  if (!profile) throw new Error('Для генерации выберите расу из справочника.')

  const stats = mapStats(key => ({ base: profile.base[key] + d10() + d10(), advances: 0 }))
  const maxWounds = profile.wounds[d10() - 1]
  const fate = profile.fate[d10() - 1]
  return charSchema.parse({
    ...identity(), name, race, career, portrait: 0,
    age: '', origin: '', appearance: '', history: '', notes: '',
    stats, attacks: 1, movement: profile.movement, magic: 0, insanity: 0,
    wounds: maxWounds, maxWounds, fortune: fate, fate, xp: 0, spentXP: 0,
    skills: [], talents: [], items: [], spells: [],
    gold: 0, silver: 0, copper: 0,
    armour: { head: 0, body: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
  })
}

export function loadStatus(c:Character){ return calculateLoad(c,carryingCapacity(c)) }

export function current(c: Character, key: Attribute): number {
  if(c.fourth && key==='ag') return loadStatus(c).agility
  return initialValue(c,key) + c.stats[key]!.advances
}

export function statsOf(c: Character) {
  return { ...mapStats(key => current(c, key)), i: c.fourth ? current(c, 'i') : 0, dex: c.fourth ? current(c, 'dex') : 0 }
}

export function skillTarget(c: Character, skill: Skill): number | null {
  const value = current(c, skill.stat)
  if (c.fourth) return skill.basic || skill.level ? value + skill.level : null
  // WFRP 2e, p. 89. An untrained basic test rounds the halved characteristic up.
  if (!skill.level) return skill.basic ? Math.ceil(value / 2) : null
  return value + (skill.level - 1) * 10
}

const fileSchema = z.strictObject({
  format: z.enum(['wfrp-2e', 'wfrp-4e']),
  version: z.literal(version),
  character: charSchema,
})

export function exportJSON(c: Character): string {
  return serialize(charSchema.parse(c))
}

export function importJSON(source: string): Character {
  if (byteSize(source) > MAX_FILE_BYTES) throw new Error('Файл больше 1 МиБ.')
  let data: unknown
  try {
    data = JSON.parse(source.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('Не удалось прочитать JSON. Проверьте содержимое файла.')
  }
  const result = fileSchema.safeParse(data)
  if (!result.success) {
    const issue = result.error.issues[0]
    if (issue.path[0] === 'version') throw new Error('Эта версия файла персонажа пока не поддерживается.')
    if (issue.path[0] !== 'character') throw new Error('Ожидался файл персонажа WFRP 2-й или 4-й редакции.')
    if (issue.code === 'custom') throw new Error(issue.message)
    throw new Error(`Проверьте поле «${issue.path.join('.')}» в файле персонажа.`)
  }
  if ((result.data.format === 'wfrp-4e') !== !!result.data.character.fourth)
    throw new Error('Редакция WFRP в файле не соответствует листу персонажа.')
  // Never reuse another file's identity, including on repeated imports of a backup.
  return { ...result.data.character, ...identity() }
}

export function profileOf(race: string) {
  const group = peoples.find(p => p.name === race)?.profile ?? race
  return profiles.find(p => p.name === group)
}

export function resourceLimits(c: Character) {
  return {
    fortune: c.fate + ranks(c,153),
    resolve: (c.fourth?.resilience ?? 0) + ranks(c,135),
  }
}

export function carryingCapacity(c: Character) {
  return Math.floor(current(c, 's') / 10) + Math.floor(current(c, 't') / 10)
    + 2 * ranks(c,21) + ranks(c,119)
}

export function corruptionLimit(c: Character) {
  return Math.floor(current(c, 't') / 10) + Math.floor(current(c, 'wp') / 10) + ranks(c,44)
}

export function health(c: Character) {
  const { s, t, wp } = statsOf(c)
  const size = c.customRace ? undefined : profileOf(c.race)?.size
  const strength = size === 'small' ? 0 : Math.floor(s / 10)
  return (strength + 2 * Math.floor(t / 10) + Math.floor(wp / 10)) * (size === 'large' ? 2 : 1)
    + ranks(c,51) * Math.floor(t / 10)
}

export function toggleTalent(c:Character,index:number):Character {
  const entry=c.talents[index]
  if(!c.fourth?.autoTalents||!entry||entry.trait||entry.rank===0) return c
  const talents=c.talents.map((t,i)=>i===index?{...t,active:!active(c,t)}:t)
  return recalc({...c,talents})
}

export function recalc(c: Character, fresh = false): Character {
  if (!c.fourth) return c
  const maxWounds = Math.max(0, health(c) + c.fourth.woundAdjustment)
  const damage = fresh ? 0 : c.maxWounds - c.wounds
  const limits = resourceLimits(c)
  return { ...c, maxWounds, wounds: Math.max(0, maxWounds - damage),
    fortune: Math.min(limits.fortune, c.fortune),
    fourth: { ...c.fourth, resolve: Math.min(limits.resolve, c.fourth.resolve) } }
}

export function createFourth(name: string, race: string, career = ''): Character {
  const p = profileOf(race)
  if (!p) throw new Error('Выберите народ из справочника.')
  const roll = (key: Attribute) => ({ base: p.base[key] + d10() + d10(), advances: 0 })
  const stats = { ...mapStats(roll), i: roll('i'), dex: roll('dex') }
  const fate = p.fate + Math.ceil(p.extra / 2)
  const resilience = p.resilience + Math.floor(p.extra / 2)
  return charSchema.parse(recalc({
    ...identity(), name, race, career, portrait: race==='Огры'?ogrePortrait:0, stats, age: '', origin: '', appearance: '', history: '', notes: '',
    countCoinWeight:false,
    movement: p.movement, fate, fortune: fate, wounds: 0, maxWounds: 0,
    attacks: 0, magic: 0, insanity: 0, xp: 0, spentXP: 0,
    skills: [], talents: [], items: [], spells: [], gold: 0, silver: 0, copper: 0,
    armour: { head: 0, body: 0, leftArm: 0, rightArm: 0, leftLeg: 0, rightLeg: 0 },
    fourth: { resilience, resolve: resilience, advantage: 0, corruption: 0, woundAdjustment: 0,
      preferences:{sheetView:'classic',legacy:false,homebrew:false},
      levelId: 0, motivation: '', sign: '', shortGoal: '', longGoal: '', party: '', effects: '' },
  }, true))
}

export function flippedSuccess(target:number,value:number){
  const flipped=(value%10)*10+Math.floor(value%100/10)||100
  return !testResult4(target,value).pass&&testResult4(target,flipped).pass?flipped:undefined
}

export function testResult4(target: number, roll: number, talentBonus=0) {
  const pass = roll <= 5 || (roll <= 95 && roll <= target)
  const levels = Math.trunc(target / 10) - Math.floor(roll / 10)
  return { pass, levels: pass ? (roll > target ? 1 : levels)+talentBonus : roll <= target ? -1 : levels }
}
