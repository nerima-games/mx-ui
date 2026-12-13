export const required = <T>(value: T | null | undefined): T => {
  if (value === null || typeof value === 'undefined') { throw new Error('Expected value to be present') }
  return value
}
