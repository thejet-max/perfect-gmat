import type { MasteryRule } from '../content/types'

export interface MasteryResult {
  mastered: boolean
  correct: number
  consideredOutOf: number
}

/**
 * Applies curriculum.json's masteryRule, generically — nothing here assumes
 * 10 questions or an 8-correct threshold; those come from the rule itself.
 *
 * `firstTryResults`: one boolean per question that has been attempted at
 * least once, in the chronological order those first attempts happened,
 * true = got it right on that first try.
 * `totalQuestionsInUnit`: how many questions the unit defines in curriculum.json
 * right now (independent of how many have been attempted so far).
 */
export function evaluateMastery(
  totalQuestionsInUnit: number,
  firstTryResults: boolean[],
  rule: MasteryRule,
): MasteryResult {
  if (totalQuestionsInUnit <= rule.outOf) {
    // Fixed rule: mastered once >= firstTryCorrect of this unit's (<= outOf)
    // questions have been answered correctly on the first try. Since a
    // question's first-try result never changes, this becomes final once
    // every question has been attempted once.
    const correct = firstTryResults.filter(Boolean).length
    return {
      mastered: correct >= rule.firstTryCorrect,
      correct,
      consideredOutOf: totalQuestionsInUnit,
    }
  }

  // Rolling rule for units that grow past `outOf` questions: 85% of the most
  // recent 20 first-try attempts (or fewer, if the unit doesn't have 20 yet).
  const considered = firstTryResults.slice(-20)
  const correct = considered.filter(Boolean).length
  const required = Math.ceil(0.85 * considered.length)
  return {
    mastered: considered.length > 0 && correct >= required,
    correct,
    consideredOutOf: considered.length,
  }
}
