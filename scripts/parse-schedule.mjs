#!/usr/bin/env node
// Turns iRacing's season schedule PDF (as plain text, e.g. `pdftotext -raw`
// or a copy-paste of the whole PDF) into series templates for the start screen.
//
//   node scripts/parse-schedule.mjs <schedule.txt> [season label]
//
// Writes src/data/series.json and adds any new cars and tracks to
// src/data/catalog.json. Review the diff before committing.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const [input, seasonArg] = process.argv.slice(2)
if (!input) {
  console.error('Usage: node scripts/parse-schedule.mjs <schedule.txt> [season label]')
  process.exit(1)
}

const lines = readFileSync(input, 'utf8')
  .split(/\r?\n/)
  .map((l) => l.replace(/\s+/g, ' ').trim())

// ---------------------------------------------------------------- contents
// The table of contents lists every series under its category and licence
// group, which is more reliable than the body for both.
const categories = { OVAL: 'Oval', 'SPORTS CAR': 'Sports car', 'FORMULA CAR': 'Formula car', 'DIRT OVAL': 'Dirt oval', 'DIRT ROAD': 'Dirt road', UNRANKED: 'Unranked' }
const toc = []
let category = null
let license = null
for (const line of lines) {
  const m = line.match(/^(.*?)\s*(?:\. ){5,}\.?\s*\d*$/)
  if (!m) continue
  const name = m[1].trim()
  if (categories[name]) {
    category = categories[name]
    continue
  }
  const group = name.match(/^(R|D|C|B|A) Class Series \(/)
  if (group) {
    license = group[1]
    continue
  }
  if (!toc.some((t) => t.name === name)) toc.push({ name, category, license })
}

const season = seasonArg ?? toc.map((t) => t.name.match(/(\d{4}) Season (\d)/)).find(Boolean)?.slice(1).join(' S')

// ------------------------------------------------------------------- body
const firstBody = lines.findIndex((l, i) => i > 0 && toc.length && l === toc[0].name)
const starts = []
for (let i = firstBody; i < lines.length; i++) {
  const t = toc.find((s) => s.name === lines[i])
  if (t && !starts.some((s) => s.toc === t)) starts.push({ toc: t, at: i })
}

const licenseLine = /^(Rookie|Class [A-D]|Pro)\b.*-->/
const weekLine = /^Week (\d+) \((\d{4}-\d{2}-\d{2})\) (.*)$/
const timeLine = /^\((\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})/
const isNoise = (l) => l === '' || /^\d+$/.test(l) || Object.keys(categories).includes(l) || /^[RDCBA] Class Series \(/.test(l)

// Every car named in a series header, to tell a week's car list apart from
// the end of a long track name that wrapped onto the next line.
const knownCars = new Set()
for (let s = 0; s < starts.length; s++) {
  const end = s + 1 < starts.length ? starts[s + 1].at : lines.length
  const head = lines.slice(starts[s].at + 1, end)
  const li = head.findIndex((l) => licenseLine.test(l))
  if (li > 0) for (const c of splitList(head.slice(0, li).join(' '))) knownCars.add(c)
}

function splitList(text) {
  // Cars are comma separated; a few names have commas of their own in brackets.
  return text
    .split(/,\s+(?![^()]*\))/)
    .map((s) => s.trim())
    .filter(Boolean)
}

function timeOfDay(hour) {
  if (hour < 5 || hour >= 20) return 'night'
  if (hour < 10) return 'morning'
  if (hour < 17) return 'day'
  return 'evening'
}

function slug(s) {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

// Short, readable series name: drop the season suffix but keep "Fixed".
function displayName(name) {
  const fixed = /\bFixed\b/i.test(name)
  let n = name
    .replace(/\s*-?\s*\d{4}\s*-?\s*Season\s*\d+\s*/gi, ' ')
    .replace(/\s*-?\s*\b20\d\d Season\b/gi, ' ')
    .replace(/\s*-?\s*\bFixed\b\s*/gi, ' ')
    .replace(/\s+-\s*$/, '')
    .replace(/^\s*-\s+/, '')
    .replace(/\s+-\s+-\s+/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(/\s+-$/, '')
  return fixed ? `${n} (Fixed)` : n
}

const series = []
for (let s = 0; s < starts.length; s++) {
  const { toc: t, at } = starts[s]
  const end = s + 1 < starts.length ? starts[s + 1].at : lines.length
  const body = lines.slice(at + 1, end).filter((l) => !isNoise(l) || /^\d+$/.test(l))

  const li = body.findIndex((l) => licenseLine.test(l))
  if (li < 0) {
    console.warn(`! no licence line: ${t.name}`)
    continue
  }
  const cars = splitList(body.slice(0, li).join(' ')).filter((c) => !/^See race week/i.test(c))
  const minEntries = body.findIndex((l, i) => i > li && /^Min entries/.test(l))
  const raceTimes = body
    .slice(li + 1, minEntries < 0 ? li + 2 : minEntries)
    .join(' ')
    .replace(/^Races? /, '')
    .replace(/^on every hour on the hour \| /, 'Every hour on the hour, ')
    .replace(/^at every /, 'Every ')
    .replace(/^at (.)/, 'At $1')
    .replace(/^on the hour every hour$/, 'Every hour on the hour')
    .trim()
    .replace(/^./, (c) => c.toUpperCase())

  const races = []
  const lengths = []
  for (let i = 0; i < body.length; i++) {
    const m = body[i].match(weekLine)
    if (!m) continue
    let track = m[3]
    let j = i + 1
    const extra = []
    while (j < body.length && !timeLine.test(body[j]) && !weekLine.test(body[j])) extra.push(body[j++])
    // Lines before the in-game time are either the rest of a long track name
    // or cars for that week. A short line without commas that makes a track
    // name we have not seen whole is the former.
    if (extra.length && !extra[0].includes(',') && extra[0].split(' ').length <= 3 && !knownCars.has(extra[0])) {
      track = `${track} ${extra[0]}`
    }
    let tod
    const tm = body[j]?.match(timeLine)
    if (tm) tod = timeOfDay(Number(tm[2]))
    let k = j + 1
    while (k < body.length && !weekLine.test(body[k])) {
      const lm = body[k].match(/^(\d+) (laps|mins)$/) || body[k].match(/^F:(\d+)(L)$/) || (/^\d+$/.test(body[k]) && /^(laps|mins)$/.test(body[k + 1] ?? '') ? [null, body[k], body[k + 1]] : null)
      if (lm) {
        lengths.push({ value: Number(lm[1]), unit: lm[2] === 'mins' ? 'minutes' : 'laps' })
        break
      }
      k++
    }
    // "Track - Config"; a few track names have a dash of their own.
    const parts = track.split(' - ')
    let n = 1
    if ((/^\[Legacy\]/.test(parts[0]) && /^\d{4}$/.test(parts[1] ?? '')) || /^Circuito de Jerez$/.test(parts[0])) n = 2
    const race = { id: '', date: m[2], track: parts.slice(0, n).join(' - ') }
    if (parts.length > n) race.config = parts.slice(n).join(' - ').replace(/^(.+) - \1$/, '$1')
    if (tod) race.timeOfDay = tod
    races.push({ week: Number(m[1]), ...race })
  }

  // Most common length goes on the series; it's what the poster shows.
  const counts = new Map()
  for (const l of lengths) {
    const key = `${l.value} ${l.unit}`
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
  const length = top ? { value: Number(top[0].split(' ')[0]), unit: top[0].split(' ')[1] } : undefined

  // Fill gaps so week numbers line up with the season (e.g. a series that
  // races only on some weeks).
  const byWeek = new Map(races.map((r) => [r.week, r]))
  const maxWeek = Math.max(0, ...races.map((r) => r.week))
  const id = slug(displayName(t.name))
  const filled = []
  for (let w = 1; w <= maxWeek; w++) {
    const r = byWeek.get(w)
    if (r) {
      const { week: _week, ...rest } = r
      filled.push({ ...rest, id: `${id}-w${w}` })
    } else filled.push({ id: `${id}-w${w}`, track: '', skip: true })
  }

  series.push({
    id,
    kind: 'season',
    name: displayName(t.name),
    category: t.category,
    season,
    license: t.license ?? 'R',
    setup: /\bFixed\b/i.test(t.name) ? 'Fixed' : 'Open',
    raceTimes: raceTimes || undefined,
    length,
    cars,
    races: filled,
  })
}

// --------------------------------------------------------------- classes
// Group each series' cars by the catalogue's car classes; cars the catalogue
// doesn't know form one class named after the series.
const catalogPath = join(root, 'src/data/catalog.json')
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'))
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const classOf = new Map()
for (const [cls, cars] of Object.entries(catalog.carClasses)) for (const c of cars) classOf.set(norm(c), cls)

// Extra class rules for cars the catalogue doesn't list yet.
const rules = [
  [/\bGTP\b|Hybrid V8|963|499P|ARX-06|Valkyrie|LMH/, 'GTP'],
  [/^(BMW M2 Racing|Renault Clio)/, 'Production'],
  [/\bGTO\b/, 'GTO'],
  [/Dallara P217|LMP2/, 'LMP2'],
  [/JS P320|LMP3/, 'LMP3'],
  [/GT3\b(?! Cup)/, 'GT3'],
  [/GT4\b/, 'GT4'],
  [/GTE\b|RSR|GTLM/, 'GTE'],
  [/TCR\b/, 'TCR'],
  [/911 GT3 Cup/, 'Porsche Cup'],
]
const unknown = new Map()
for (const s of series) {
  const groups = new Map()
  for (const car of s.cars) {
    let cls = classOf.get(norm(car))
    if (!cls) for (const [re, name] of rules) if (re.test(car)) { cls = name; break }
    if (!cls) unknown.set(car, (unknown.get(car) ?? 0) + 1)
    const key = cls ?? ''
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(car)
  }
  // Cars without a known class: "Car"/"Cars" when they're the whole field,
  // "Other" next to named classes.
  s.classes = [...groups.entries()].map(([name, cars]) => ({
    name: name || (groups.size > 1 ? 'Other' : cars.length > 1 ? 'Cars' : 'Car'),
    cars,
  }))
  for (const c of s.classes)
    if (catalog.carClasses[c.name] || rules.some(([, n]) => n === c.name)) {
      const list = (catalog.carClasses[c.name] ??= [])
      for (const car of c.cars) if (!list.some((x) => norm(x) === norm(car))) list.push(car)
    }
  delete s.cars
}

writeFileSync(join(root, 'src/data/series.json'), JSON.stringify(series, null, 2) + '\n')

// Add tracks and configurations to the catalogue so the editor offers them.
for (const s of series)
  for (const r of s.races) {
    if (!r.track) continue
    const list = (catalog.tracks[r.track] ??= [])
    if (r.config && !list.includes(r.config)) list.push(r.config)
  }
catalog.tracks = Object.fromEntries(Object.entries(catalog.tracks).sort(([a], [b]) => a.localeCompare(b)))
writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n')

console.log(`${series.length} series (${season}), ${toc.length} in contents`)
const missing = toc.filter((t) => !series.some((s) => s.name === displayName(t.name)))
if (missing.length) console.log('missing:', missing.map((m) => m.name))
