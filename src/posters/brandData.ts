import { brands, carBrands } from '../data/catalog'
import type { CarClass } from '../types'

// Turns stored SVG markup into an <img> source drawn in the poster's text
// colour. An <img> never runs scripts, so pasted SVGs are safe to show.
export function logoSrc(svg: string, colour = '#fff') {
  let s = svg.replace(/<\?xml[^>]*>/, '').replace(/<title>[\s\S]*?<\/title>/g, '').trim()
  if (!/<svg[^>]*\sfill=/.test(s.slice(0, s.indexOf('>') + 1))) s = s.replace(/<svg/, `<svg fill="${colour}"`)
  if (!/xmlns=/.test(s)) s = s.replace(/<svg/, '<svg xmlns="http://www.w3.org/2000/svg"')
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`
}

// Car names differ in small ways between seasons ("EVO" vs "Evo"), so match loosely.
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const brandOf = new Map(Object.entries(carBrands).map(([car, brand]) => [norm(car), brand]))

export interface ClassBrands {
  logos: { brand: string; svg?: string }[]
  unbranded: string[] // short names of cars with no brand set
}

// One logo per car (repeated for several cars of a brand), grouped by brand.
export function classBrands(cls: CarClass): ClassBrands {
  const logos: ClassBrands['logos'] = []
  const unbranded: string[] = []
  for (const car of cls.cars) {
    const brand = brandOf.get(norm(car))
    if (brand) logos.push({ brand, svg: brands[brand]?.svg })
    else unbranded.push(car)
  }
  logos.sort((a, b) => a.brand.localeCompare(b.brand))
  // A one-car class without a brand: the class name already says it all.
  if (cls.cars.length === 1 && !logos.length) return { logos, unbranded: [] }
  // "Formula Vee - Sabre" in class "Formula Vee" → "Sabre".
  const prefix = cls.name.toLowerCase()
  const short = unbranded.map((car) =>
    car.toLowerCase().startsWith(prefix) ? car.slice(prefix.length).replace(/^[\s\-–:]+/, '') || car : car,
  )
  return { logos, unbranded: short }
}
