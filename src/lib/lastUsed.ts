// UI convenience state only (last-used form picks, an in-progress draft) —
// deliberately kept out of Dexie so export/import stays a clean dump of your
// actual study data, not transient per-device UI state.

const LAST_USED_KEY = 'perfect-gmat:log-last-used'
const DRAFT_KEY = 'perfect-gmat:log-draft'

export interface LogFormState {
  source: string
  section: string
  unitId: string
  questionRef: string
  difficulty: string
  result: string
  missReason: string | null
  seconds: string
  takeaway: string
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage can be unavailable (private browsing quota) — losing this
    // convenience state isn't worth failing the save over.
  }
}

export type LastUsedPicks = Pick<LogFormState, 'source' | 'section' | 'unitId'>

export function getLastUsedPicks(): LastUsedPicks | null {
  return readJson<LastUsedPicks>(LAST_USED_KEY)
}

export function setLastUsedPicks(picks: LastUsedPicks): void {
  writeJson(LAST_USED_KEY, picks)
}

export function getLogDraft(): LogFormState | null {
  return readJson<LogFormState>(DRAFT_KEY)
}

export function setLogDraft(draft: LogFormState): void {
  writeJson(DRAFT_KEY, draft)
}

export function clearLogDraft(): void {
  localStorage.removeItem(DRAFT_KEY)
}
