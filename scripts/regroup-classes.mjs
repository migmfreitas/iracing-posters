#!/usr/bin/env node
// Re-sorts every series template's cars into the catalogue's car classes, e.g.
// after classes were renamed or split on the admin page.
//
//   node scripts/regroup-classes.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classGrouper } from './classes.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const seriesPath = join(root, 'src/data/series.json')
const catalog = JSON.parse(readFileSync(join(root, 'src/data/catalog.json'), 'utf8'))
const series = JSON.parse(readFileSync(seriesPath, 'utf8'))
const { group, unknown } = classGrouper(catalog)
for (const s of series) s.classes = group(s.classes.flatMap((c) => c.cars))
writeFileSync(seriesPath, JSON.stringify(series, null, 2) + '\n')
console.log(`Regrouped ${series.length} series.`)
if (unknown.size) console.log('Cars with no class in the catalogue (each shown as its own class):', [...unknown])
