const UNIT_STEP = 1000
const ONE_DECIMAL_BELOW = 10
const DECIMAL_SHIFT = 10
const UNITS = ['KB', 'MB', 'GB', 'TB'] as const

/** A byte count as a player reads it, in decimal units: `512 B`, `4.2 MB`, `95 GB`. */
export const byteSizeText = (bytes: number): string => {
  let size = bytes
  let shown = 'B'
  for (const unit of UNITS) {
    if (Math.round(size) < UNIT_STEP) { break }
    size /= UNIT_STEP
    shown = unit
  }
  if (size < ONE_DECIMAL_BELOW) { return `${Math.round(size * DECIMAL_SHIFT) / DECIMAL_SHIFT} ${shown}` }
  return `${Math.round(size)} ${shown}`
}
