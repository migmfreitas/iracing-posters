// Lists that feed the editor's suggestions. They live in catalog.json, which the
// admin page (#/admin) edits; anything typed that isn't listed still works.
import data from './catalog.json'

export interface Brand {
  svg?: string // single-colour SVG markup; without one the poster shows the name as a wordmark
}

export interface Catalog {
  carClasses: Record<string, string[]>
  tracks: Record<string, string[]>
  raceTimePresets: string[]
  carBrands: Record<string, string> // car → brand name
  brands: Record<string, Brand>
}

export const catalog: Catalog = data
export const { carClasses, tracks, raceTimePresets, carBrands, brands } = catalog

// Every car the catalogue knows, in class order.
export const allCars = (classes: Record<string, string[]>) => [...new Set(Object.values(classes).flat())]
