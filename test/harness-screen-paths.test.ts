import { describe, expect, it } from 'vitest'
import { SCENARIO_REGISTRY } from '../apps/browser-harness/scenario-registry'
import { parseHarnessUrl, serializeHarnessState } from '../apps/browser-harness/url-state'

describe('screen paths', () => {
  it.each([
    ['/S01/default', 'main-menu', 'default'],
    ['/S07/default', 'pause', 'paused'],
    ['/S08/default', 'inventory', 'default'],
  ])('resolves %s to the same state as its query form', (path, screen, scenario) => {
    const pathState = parseHarnessUrl('?lang=ja', SCENARIO_REGISTRY, path)
    const queryState = parseHarnessUrl(`?screen=${screen}&scenario=${scenario}&lang=ja`, SCENARIO_REGISTRY)
    expect(pathState.issues).toEqual([])
    expect(pathState.state).toEqual(queryState.state)
    expect(parseHarnessUrl(serializeHarnessState(pathState.state), SCENARIO_REGISTRY).state).toEqual(pathState.state)
  })

  it('resolves registered specification states and rejects unregistered paths', () => {
    const [example] = SCENARIO_REGISTRY
    if (example === undefined) { throw new Error('scenario registry is empty') }
    const registry = [...SCENARIO_REGISTRY, { ...example, screen: 'S01', id: 'firstRun', isDefault: true }]
    expect(parseHarnessUrl('', registry, '/S01/firstRun').state).toMatchObject({ screen: 'S01', scenario: 'firstRun' })
    expect(parseHarnessUrl('', registry, '/S01/returning').issues).toEqual([{ field: 'path', message: 'Unknown screen path "/S01/returning".' }])
    expect(parseHarnessUrl('', registry, '/invalid/path').issues[0]?.field).toBe('path')
  })

  it('prefers a registered canonical scenario to an existing alias', () => {
    const [example] = SCENARIO_REGISTRY
    if (example === undefined) { throw new Error('scenario registry is empty') }
    const registry = [...SCENARIO_REGISTRY, { ...example, screen: 'S07', id: 'default', isDefault: true }]
    const path = parseHarnessUrl('', registry, '/S07/default')
    const query = parseHarnessUrl('?screen=S07&scenario=default', registry)
    expect(path.issues).toEqual([])
    expect(path.state).toMatchObject({ screen: 'S07', scenario: 'default' })
    expect(path.state).toEqual(query.state)
  })

  it('resolves a non-default state through both URL forms', () => {
    const [example] = SCENARIO_REGISTRY
    if (example === undefined) { throw new Error('scenario registry is empty') }
    const registry = [
      ...SCENARIO_REGISTRY,
      { ...example, screen: 'S03', id: 'default', isDefault: true },
      { ...example, screen: 'S03', id: 'showDelete', isDefault: false },
    ]
    const path = parseHarnessUrl('', registry, '/S03/showDelete')
    const query = parseHarnessUrl('?screen=S03&scenario=showDelete', registry)
    expect(path.issues).toEqual([])
    expect(query.issues).toEqual([])
    expect(query.state).toMatchObject({ screen: 'S03', scenario: 'showDelete' })
    expect(path.state).toEqual(query.state)
    expect(parseHarnessUrl('?screen=main-menu&scenario=load-world-one', registry).state)
      .toMatchObject({ screen: 'main-menu', scenario: 'load-world-one' })
  })
})
