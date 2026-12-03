// Ready-made flashcard decks for facts worth memorizing cold, independent of
// curriculum.json (these are drilling aids, not lesson/question content).
// Each is offered as a one-tap "add this deck" in Review; once added, it's
// just ordinary cards — delete or edit them like any other.

export interface StarterCard {
  front: string
  back: string
}

export interface StarterDeck {
  name: string
  cards: StarterCard[]
}

export const STARTER_DECKS: StarterDeck[] = [
  {
    name: 'Fraction, decimal & percent',
    cards: [
      { front: '1/2', back: '0.5 = 50%' },
      { front: '1/3, 2/3', back: '0.333, 0.667 ≈ 33.3%, 66.7%' },
      { front: '1/4, 3/4', back: '0.25, 0.75 = 25%, 75%' },
      { front: '1/5', back: '0.2 = 20%' },
      { front: '1/6, 5/6', back: '0.167, 0.833 ≈ 16.7%, 83.3%' },
      { front: '1/8, 3/8, 5/8, 7/8', back: '0.125, 0.375, 0.625, 0.875 = 12.5%, 37.5%, 62.5%, 87.5%' },
      { front: '1/9', back: '0.111 ≈ 11.1%' },
      { front: '1/12', back: '0.0833 ≈ 8.3%' },
      { front: '1/16', back: '0.0625 = 6.25%' },
      { front: '1/20, 1/25', back: '0.05, 0.04 = 5%, 4%' },
    ],
  },
]
