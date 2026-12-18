import { afterEach, describe, expect, it, vi } from 'vitest'
import races from '../src/data/races.json'
import sample from '../docs/example.json?raw'
import {
  charSchema, createCharacter, createFourth, exportJSON, importJSON, MAX_FILE_BYTES,
  skillTarget, statKeys, statsOf, type Skill,
} from '../src/model'

it('выбирает портрет огра при создании и сохраняет ручной выбор в JSON',()=>{
  const c=createFourth('Гром','Огры')
  expect(c.portrait).toBe(8)
  expect(importJSON(exportJSON(c)).portrait).toBe(8)
  expect(importJSON(exportJSON({...c,portrait:2})).portrait).toBe(2)
})

const player = () => createCharacter('Клара', 'Человек', 'Студент')

describe('Начальный профиль WFRP 2e', () => {
  afterEach(() => { vi.restoreAllMocks() })

  it.each(races)('$name получает 2к10 и два независимых броска ресурсов', race => {
    const random = vi.spyOn(Math, 'random')
    for (const _key of statKeys) {
      random.mockReturnValueOnce(0).mockReturnValueOnce(0.999)
    }
    random.mockReturnValueOnce(0).mockReturnValueOnce(0.999)
    const c = createCharacter('Финн', race.name, '')
    for (const key of statKeys) {
      expect(c.stats[key]).toEqual({ base: race.base[key] + 11, advances: 0 })
    }
    expect(c).toMatchObject({
      movement: race.movement,
      wounds: race.wounds[0], maxWounds: race.wounds[0],
      fortune: race.fate[9], fate: race.fate[9],
      attacks: 1, xp: 0, spentXP: 0,
    })
  })

  it('не применяет параметры другой расы при опечатке', () => {
    expect(() => createCharacter('Финн', 'Неизвестная раса', '')).toThrow(/расу/)
  })
})

describe('Характеристики и проверки навыков', () => {
  const c = player()
  c.stats.int = { base: 26, advances: 5 }
  const skill: Skill = { name: 'Восприятие', stat: 'int', basic: true, level: 0 }

  it('добавляет купленные пункты и округляет половину вверх', () => {
    expect(statsOf(c).int).toBe(31)
    expect(skillTarget(c, skill)).toBe(16)
    expect(skillTarget(c, { ...skill, basic: false })).toBeNull()
  })

  it.each([1, 2, 3])('рассчитывает освоенный навык уровня %i', level => {
    expect(skillTarget(c, { ...skill, level })).toBe([31, 41, 51][level - 1])
  })
})

describe('Обмен листами', () => {
  it('импортирует пример, выгруженный в браузере', () => {
    const c = importJSON(sample)
    expect(c).toMatchObject({ name: 'Торвальд', race: 'Гном', wounds: 10, maxWounds: 11 })
    expect(skillTarget(c, c.skills[0])).toBe(42)
  })

  it('сохраняет весь лист, присваивая каждой импортированной копии новый ID и дату', () => {
    const c = player()
    c.updatedAt = '2020-01-01T00:00:00.000Z'
    c.skills.push({ name: 'Восприятие', stat: 'int', basic: true, level: 2 })
    c.talents.push({ name: 'Везение', notes: '' })
    c.spells.push({ name: 'Свет', casting: 3, notes: 'Фонарь' })
    c.items.push({ name: 'Книга', quantity: 2, weight: 12.5, notes: '' })
    c.armour.leftLeg = 2
    c.notes = '  Глава первая\n\n🌒 Прибытие в Мидденхейм   '

    const file = exportJSON(c)
    const first = importJSON(file)
    const second = importJSON('\uFEFF' + file)
    expect(new Set([first.id, second.id, c.id]).size).toBe(3)
    expect(first.updatedAt).not.toEqual(c.updatedAt)
    expect(first).toEqual({ ...c, id: first.id, updatedAt: first.updatedAt })
    expect(charSchema.parse(first)).toEqual(first)
  })

  it('отклоняет синтаксические ошибки, другой формат, версию и лишние поля', () => {
    const file = JSON.parse(exportJSON(player()))
    expect(() => importJSON('{')).toThrow(/JSON/)
    expect(() => importJSON('null')).toThrow(/WFRP/)
    expect(() => importJSON(JSON.stringify({ ...file, format: 'wfrp-4e' }))).toThrow(/WFRP/)
    expect(() => importJSON(JSON.stringify({ ...file, version: 2 }))).toThrow(/версия/)
    file.character.stats.ag.extra = true
    expect(() => importJSON(JSON.stringify(file))).toThrow(/stats.ag/)
  })

  it('ограничивает размер в байтах UTF-8 даже при коротком тексте', () => {
    const source = 'я'.repeat(MAX_FILE_BYTES / 2 + 1)
    expect(() => importJSON(source)).toThrow(/1 МиБ/)
    const c = player()
    c.talents = Array.from({ length: 30 }, () => ({ name: 'Талант', notes: 'я'.repeat(20000) }))
    expect(() => exportJSON(c)).toThrow(/1 МиБ/)
  })

  it.each([
    { name: '  ' }, { name: 'а'.repeat(121) }, { notes: '\u0000' }, { notes: '\uD800' },
    { id: 'foreign' }, { updatedAt: '2021-02-29T00:00:00Z' }, { portrait: 9 },
    { wounds: 2, maxWounds: 1 }, { fortune: 1, fate: 0 }, { xp: 50, spentXP: 100 },
    { copper: -1 }, { movement: 2.5 }, { attacks: '1' }, { stats: {} }, { armour: {} },
    { skills: [{ name: 'Торг', stat: 'fel', basic: true, level: 4 }] },
    { skills: [{ name: 'Торг', stat: 'missing', basic: true, level: 1 }] },
  ])('отклоняет некорректное значение %#', patch => {
    const file = JSON.parse(exportJSON(player()))
    Object.assign(file.character, patch)
    expect(() => importJSON(JSON.stringify(file))).toThrow()
  })
})
