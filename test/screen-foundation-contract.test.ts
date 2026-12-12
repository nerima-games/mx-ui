import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import fixture from './fixtures/screen-strings.json'
import { SCREEN_STRINGS } from '../src/screens/strings'

const declarations = (css: string): Record<string, string> => {
  const root = css.replace(/\/\*[\s\S]*?\*\//gu, '').match(/:root\s*\{(?<root>[^}]*)\}/u)?.groups?.['root'] ?? ''
  return Object.fromEntries([...root.matchAll(/(?<name>--[\w-]+)\s*:\s*(?<value>[^;]+);/gu)].map((match) => [match.groups?.['name'], match.groups?.['value']?.trim()]))
}

describe('screen foundation specification', () => {
  it('matches all 722 localized strings including placeholders', () => {
    expect(Object.keys(fixture.strings)).toHaveLength(722)
    expect(SCREEN_STRINGS).toStrictEqual(fixture.strings)
  })

  it('matches every token in the foundation specification', () => {
    const expected = declarations(readFileSync(new URL('./fixtures/foundation-tokens.css', import.meta.url), 'utf8'))
    const actual = declarations(readFileSync(new URL('../src/application/tokens.css', import.meta.url), 'utf8'))
    expect(Object.keys(expected).length).toBeGreaterThan(30)
    expect(actual).toStrictEqual(expected)
  })
})
