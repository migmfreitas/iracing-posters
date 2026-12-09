// Groups a series' cars into the catalogue's car classes (src/data/catalog.json,
// editable on the admin page). A car the catalogue doesn't know becomes a
// class of its own, named after the car, and is reported so it can be added.
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

export function classGrouper(catalog) {
  const classOf = new Map()
  const order = Object.keys(catalog.carClasses)
  for (const [cls, cars] of Object.entries(catalog.carClasses)) for (const c of cars) classOf.set(norm(c), cls)
  const rank = (name) => (order.includes(name) ? order.indexOf(name) : order.length)
  const unknown = new Set()
  function group(cars) {
    const groups = new Map()
    for (const car of cars) {
      let cls = classOf.get(norm(car))
      if (!cls) {
        unknown.add(car)
        cls = car
      }
      if (!groups.has(cls)) groups.set(cls, [])
      groups.get(cls).push(car)
    }
    // Classes in catalogue order (fastest first, as the admin page lists them).
    return [...groups.entries()]
      .map(([name, list]) => ({ name, cars: list }))
      .sort((a, b) => rank(a.name) - rank(b.name))
  }
  return { group, unknown }
}
