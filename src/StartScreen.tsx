import { useMemo, useState } from 'react'
import { seriesTemplates } from './data/templates'
import { tracks } from './data/catalog'
import { newId } from './normalize'
import { Combo, Field, Slider } from './editor/controls'
import { defaultToggles, type License, type Project, type RaceEvent } from './types'
import './StartScreen.css'

type Choice = 'series' | 'league' | 'event'

const trackNames = Object.keys(tracks).sort((a, b) => a.localeCompare(b))

const licenseOrder: License[] = ['R', 'D', 'C', 'B', 'A', 'Pro']
const licenseName: Record<License, string> = { R: 'Rookie', D: 'Class D', C: 'Class C', B: 'Class B', A: 'Class A', Pro: 'Pro' }
const categories = [...new Set(seriesTemplates.map((t) => t.category ?? 'Other'))]
const seasons = [...new Set(seriesTemplates.map((t) => t.season).filter(Boolean))]
const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

// Everything a search can match: name, cars, classes and tracks.
const haystack = new Map(
  seriesTemplates.map((t) => [
    t.id,
    fold(
      [t.name, ...t.classes.flatMap((c) => [c.name, ...c.cars]), ...t.races.map((r) => `${r.track} ${r.config ?? ''}`)].join(
        ' ',
      ),
    ),
  ]),
)

const choices: { id: Choice; title: string; text: string }[] = [
  {
    id: 'series',
    title: 'Calendar for an iRacing series',
    text: 'Start from a ready-made series and adjust it, or put several series side by side.',
  },
  {
    id: 'league',
    title: 'Custom calendar for a league',
    text: 'Your own league or community championship, with as many weeks as you need.',
  },
  {
    id: 'event',
    title: 'Poster for an event',
    text: 'A single race: a special event or one round of a league.',
  },
]

function fromTemplate(t: RaceEvent): RaceEvent {
  const copy = structuredClone(t)
  return { ...copy, id: newId('event'), races: copy.races.map((r) => ({ ...r, id: newId('race') })) }
}

function project(series: RaceEvent[], format: Project['format']): Project {
  return { version: 2, series, fields: { ...defaultToggles }, format }
}

interface Props {
  hasSaved: boolean
  onContinue: () => void
  onStart: (project: Project) => void
}

export function StartScreen({ hasSaved, onContinue, onStart }: Props) {
  const [choice, setChoice] = useState<Choice | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState(categories[0] ?? 'all')
  const [license, setLicense] = useState<License | 'all'>('all')
  const [leagueName, setLeagueName] = useState('')
  const [weeks, setWeeks] = useState(8)
  const [eventName, setEventName] = useState('')
  const [eventTrack, setEventTrack] = useState('')
  const [eventDate, setEventDate] = useState('')

  const groups = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean)
    const match = seriesTemplates.filter(
      (t) =>
        (words.length > 0 || category === 'all' || (t.category ?? 'Other') === category) &&
        (license === 'all' || t.license === license) &&
        words.every((w) => haystack.get(t.id)!.includes(w)),
    )
    return licenseOrder
      .map((l) => ({ license: l, items: match.filter((t) => t.license === l) }))
      .filter((g) => g.items.length > 0)
  }, [query, category, license])
  const pickedTemplates = picked.map((id) => seriesTemplates.find((t) => t.id === id)!).filter(Boolean)

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  function startSeries(blank: boolean) {
    const chosen = seriesTemplates.filter((t) => picked.includes(t.id))
    const series = blank || chosen.length === 0
      ? [{ id: newId('event'), kind: 'season' as const, name: 'New series', classes: [], races: [] }]
      : chosen.map(fromTemplate)
    onStart(project(series, series.length > 1 ? 'wide' : 'fit'))
  }

  function startLeague() {
    onStart(
      project(
        [
          {
            id: newId('event'),
            kind: 'league',
            name: leagueName.trim() || 'My league',
            classes: [],
            races: Array.from({ length: weeks }, () => ({
              id: newId('race'),
              track: '',
              timeOfDay: 'day' as const,
            })),
          },
        ],
        'fit',
      ),
    )
  }

  function startEvent() {
    onStart(
      project(
        [
          {
            id: newId('event'),
            kind: 'special',
            name: eventName.trim() || 'Special event',
            classes: [],
            races: [
              {
                id: newId('race'),
                track: eventTrack,
                config: tracks[eventTrack]?.length === 1 ? tracks[eventTrack][0] : undefined,
                date: eventDate || undefined,
                timeOfDay: 'day',
              },
            ],
          },
        ],
        'fit',
      ),
    )
  }

  return (
    <div className="start">
      <header className="start-head">
        <h1>iRacing Posters</h1>
        <p>What would you like to make?</p>
      </header>

      <div className="start-choices" role="radiogroup" aria-label="Poster type">
        {choices.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={choice === c.id}
            className={`start-choice${choice === c.id ? ' on' : ''}`}
            onClick={() => setChoice(c.id)}
          >
            <strong>{c.title}</strong>
            <span>{c.text}</span>
          </button>
        ))}
      </div>

      {choice === 'series' && (
        <section className="start-step">
          <h2>Pick one or more series{seasons.length === 1 && ` · ${seasons[0]}`}</h2>
          <p className="muted">
            Every series comes filled in with its tracks, cars and race times. Each one becomes a column on the
            poster, and you can still change anything afterwards.
          </p>
          <div className="picker-filters">
            <input
              className="text"
              type="search"
              value={query}
              placeholder="Search series, cars or tracks"
              aria-label="Search series"
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className="text"
              aria-label="Discipline"
              value={query ? 'all' : category}
              onChange={(e) => {
                setCategory(e.target.value)
                setQuery('')
              }}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="all">All disciplines</option>
            </select>
            <select
              className="text"
              aria-label="License"
              value={license}
              onChange={(e) => setLicense(e.target.value as License | 'all')}
            >
              <option value="all">Any license</option>
              {licenseOrder
                .filter((l) => seriesTemplates.some((t) => t.license === l))
                .map((l) => (
                  <option key={l} value={l}>
                    {licenseName[l]}
                  </option>
                ))}
            </select>
          </div>
          {pickedTemplates.length > 0 && (
            <div className="picked" aria-label="Picked series">
              {pickedTemplates.map((t) => (
                <button key={t.id} type="button" className="picked-chip" onClick={() => toggle(t.id)}>
                  {t.name} <span aria-hidden>×</span>
                </button>
              ))}
            </div>
          )}
          {groups.length === 0 && <p className="muted">No series match that search.</p>}
          {groups.map((g) => (
            <div key={g.license} className="template-group">
              <h3>{licenseName[g.license]}</h3>
              <div className="templates">
                {g.items.map((t) => (
                  <label key={t.id} className={`template${picked.includes(t.id) ? ' on' : ''}`}>
                    <input type="checkbox" checked={picked.includes(t.id)} onChange={() => toggle(t.id)} />
                    <span className="template-name">{t.name}</span>
                    <span className="template-meta">
                      {[
                        query && t.category,
                        t.classes
                          .map((c) => (c.name === 'Car' ? c.cars[0] : c.name === 'Cars' ? `${c.cars.length} cars` : c.name))
                          .join(', '),
                        t.length && (t.length.unit === 'laps' ? `${t.length.value} laps` : `${t.length.value} min`),
                        `${t.races.filter((r) => !r.skip).length} races`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="start-actions">
            <button className="primary" disabled={picked.length === 0} onClick={() => startSeries(false)}>
              {picked.length > 1 ? `Continue with ${picked.length} series` : 'Continue'}
            </button>
            <button onClick={() => startSeries(true)}>Start with a blank series</button>
          </div>
        </section>
      )}

      {choice === 'league' && (
        <section className="start-step stack">
          <h2>Your league</h2>
          <Field label="League name">
            <input
              className="text"
              value={leagueName}
              placeholder="e.g. Sunday Night GT3"
              onChange={(e) => setLeagueName(e.target.value)}
            />
          </Field>
          <Field label="Number of rounds" hint="You can add or remove rounds later">
            <Slider label="Number of rounds" value={weeks} min={1} max={20} suffix="" onChange={setWeeks} />
          </Field>
          <div className="start-actions">
            <button className="primary" onClick={startLeague}>
              Continue
            </button>
          </div>
        </section>
      )}

      {choice === 'event' && (
        <section className="start-step stack">
          <h2>Your event</h2>
          <Field label="Event name">
            <input
              className="text"
              value={eventName}
              placeholder="e.g. Daytona 24"
              onChange={(e) => setEventName(e.target.value)}
            />
          </Field>
          <Field label="Track">
            <Combo
              label="Track"
              value={eventTrack}
              options={trackNames}
              placeholder="Start typing a track"
              onChange={setEventTrack}
            />
          </Field>
          <Field label="Date" hint="Optional">
            <input className="text" type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          </Field>
          <div className="start-actions">
            <button className="primary" onClick={startEvent}>
              Continue
            </button>
          </div>
        </section>
      )}

      {hasSaved && (
        <p className="start-continue">
          <button className="link" onClick={onContinue}>
            Continue your last poster →
          </button>
        </p>
      )}
    </div>
  )
}
