import { useState } from 'react'
import { newId } from '../normalize'
import { BrandLogo } from '../posters/brands'
import { IconButton } from '../editor/controls'

export interface BrandEntry {
  key: string
  name: string
  svg: string
}

interface Props {
  brands: BrandEntry[]
  carBrands: Record<string, string>
  cars: string[] // every car in the car classes, in class order
  onBrands: (brands: BrandEntry[]) => void
  onCarBrands: (map: Record<string, string>) => void
}

function cleanSvg(text: string): string | null {
  const start = text.indexOf('<svg')
  const end = text.lastIndexOf('</svg>')
  if (start < 0 || end < 0) return null
  return text
    .slice(start, end + 6)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\s+on\w+="[^"]*"/gi, '')
    .trim()
}

function BrandCard({
  brand,
  count,
  onChange,
  onRemove,
}: {
  brand: BrandEntry
  count: number
  onChange: (patch: Partial<BrandEntry>) => void
  onRemove: () => void
}) {
  const [paste, setPaste] = useState(false)
  const [error, setError] = useState('')

  function applySvg(text: string) {
    const svg = cleanSvg(text)
    if (!svg) return setError('That isn’t an SVG file.')
    setError('')
    setPaste(false)
    onChange({ svg })
  }

  return (
    <div className="item-card brand-card">
      <div className="item-head">
        <input
          className="text"
          aria-label="Brand name"
          placeholder="Brand name"
          value={brand.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <IconButton
          label={`Remove ${brand.name || 'brand'}`}
          onClick={() => window.confirm(`Remove "${brand.name || 'this brand'}"?`) && onRemove()}
        >
          ✕
        </IconButton>
      </div>
      <div className="brand-preview poster">
        <BrandLogo name={brand.name || 'Brand'} svg={brand.svg || undefined} />
      </div>
      <p className="small muted">
        {brand.svg ? 'Logo set' : 'No logo yet: the poster shows the name instead'} · {count} car{count === 1 ? '' : 's'}
      </p>
      <div className="inline">
        <label className="button file-button">
          Upload
          <input
            type="file"
            accept=".svg,image/svg+xml"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (file) applySvg(await file.text())
              e.target.value = ''
            }}
          />
        </label>
        <button type="button" onClick={() => setPaste((p) => !p)}>
          Paste
        </button>
        {brand.svg && (
          <button type="button" className="link" onClick={() => onChange({ svg: '' })}>
            Remove logo
          </button>
        )}
      </div>
      {paste && (
        <textarea
          className="text"
          rows={4}
          placeholder="<svg …>…</svg>"
          onChange={(e) => {
            if (e.target.value.includes('</svg>')) applySvg(e.target.value)
          }}
        />
      )}
      {error && <p className="small error-text">{error}</p>}
    </div>
  )
}

export function BrandsAdmin({ brands, carBrands, cars, onBrands, onCarBrands }: Props) {
  const [filter, setFilter] = useState('')
  const [missingOnly, setMissingOnly] = useState(false)
  const names = brands.map((b) => b.name.trim()).filter(Boolean).sort((a, b) => a.localeCompare(b))
  const count = (name: string) => Object.values(carBrands).filter((b) => b === name).length
  const shownCars = cars.filter(
    (c) => c.toLowerCase().includes(filter.toLowerCase()) && (!missingOnly || !carBrands[c]),
  )
  const unbranded = cars.filter((c) => !carBrands[c]).length

  function updateBrand(key: string, patch: Partial<BrandEntry>) {
    const before = brands.find((b) => b.key === key)
    onBrands(brands.map((b) => (b.key === key ? { ...b, ...patch } : b)))
    // Renaming a brand keeps its cars.
    if (before && patch.name !== undefined && before.name && patch.name !== before.name) {
      onCarBrands(
        Object.fromEntries(Object.entries(carBrands).map(([car, b]) => [car, b === before.name ? patch.name! : b])),
      )
    }
  }

  function setCar(car: string, brand: string) {
    const next = { ...carBrands }
    if (brand) next[car] = brand
    else delete next[car]
    onCarBrands(next)
  }

  return (
    <div className="stack">
      <p className="muted small">
        The poster shows one logo per car in each class. Logos look best as single-colour SVGs; the poster draws them in
        white. Most of these come from Simple Icons (CC0). Brand logos are trademarks of their owners.
      </p>
      <div className="inline">
        <h2 className="admin-sub">Brands</h2>
        <span className="spacer" />
        <button className="add" onClick={() => onBrands([{ key: newId('brand'), name: '', svg: '' }, ...brands])}>
          + Add brand
        </button>
      </div>
      <div className="entry-grid brand-grid">
        {brands.map((b) => (
          <BrandCard
            key={b.key}
            brand={b}
            count={count(b.name)}
            onChange={(patch) => updateBrand(b.key, patch)}
            onRemove={() => {
              onBrands(brands.filter((x) => x.key !== b.key))
              onCarBrands(Object.fromEntries(Object.entries(carBrands).filter(([, v]) => v !== b.name)))
            }}
          />
        ))}
      </div>

      <h2 className="admin-sub">Car brands</h2>
      <div className="inline">
        <input
          className="text"
          type="search"
          placeholder="Find a car"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        <label className="small nowrap">
          <input type="checkbox" checked={missingOnly} onChange={(e) => setMissingOnly(e.target.checked)} /> Only cars
          without a brand ({unbranded})
        </label>
      </div>
      <div className="car-brand-list">
        {shownCars.map((car) => (
          <label className="car-brand" key={car}>
            <span>{car}</span>
            <select className="text" value={carBrands[car] ?? ''} onChange={(e) => setCar(car, e.target.value)}>
              <option value="">No brand (show the name)</option>
              {names.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        ))}
        {shownCars.length === 0 && <p className="muted">Nothing matches.</p>}
      </div>
    </div>
  )
}
