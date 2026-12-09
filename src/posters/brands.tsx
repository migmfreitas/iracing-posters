import { logoSrc } from './brandData'

// Logos come in every shape (a round badge, a long wordmark), so size them to
// the same area rather than the same height.
const AREA = 24 * 24 * 0.8
function logoSize(svg: string) {
  const vb = /viewBox="([^"]+)"/.exec(svg)?.[1].split(/[\s,]+/).map(Number)
  const ratio = vb && vb[2] > 0 && vb[3] > 0 ? vb[2] / vb[3] : 1
  const height = Math.min(24, Math.sqrt(AREA / ratio))
  return { height, width: height * ratio }
}

export function BrandLogo({ name, svg }: { name: string; svg?: string }) {
  return svg ? (
    <img className="brand-logo" src={logoSrc(svg)} alt={name} title={name} style={logoSize(svg)} />
  ) : (
    <span className="brand-word" title={name}>
      {name}
    </span>
  )
}
