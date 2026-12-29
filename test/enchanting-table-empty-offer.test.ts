import { Result } from 'effect'
import { describe, expect, it, vi } from 'vitest'
import { enchantingOffers } from '../src/domain/enchanting-table-controller'

const { generateOffers, makeItemStack } = vi.hoisted(() => ({
  generateOffers: vi.fn(),
  makeItemStack: vi.fn(),
}))

vi.mock('@nerima-games/mc-sim', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@nerima-games/mc-sim')>()),
  generateEnchantmentTableOffers: generateOffers,
  itemStack: makeItemStack,
}))

describe('enchanting table empty offers', () => {
  it('projects an offer with no enchantments as an empty slot', () => {
    makeItemStack.mockReturnValue(
      Result.succeed({ item: { count: 1, itemId: 'diamond_sword' } }),
    )
    generateOffers.mockReturnValue(
      Result.succeed([
        { enchantments: [], lapisCost: 1, levelCost: 1 },
        undefined,
        undefined,
      ]),
    )

    const result = enchantingOffers({
      bookshelfCount: 15,
      experienceLevel: 30,
      item: { count: 1, itemId: 'diamond_sword' },
      lapisCount: 3,
      seed: 11,
    })

    expect(result).toStrictEqual(Result.succeed([undefined, undefined, undefined]))
  })
})
