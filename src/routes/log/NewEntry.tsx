import { useEffect, useState } from 'react'
import { getUnits } from '../../content/curriculum'
import { logAttempt } from '../../lib/log'
import { getLastUsedPicks, setLastUsedPicks, getLogDraft, setLogDraft, clearLogDraft } from '../../lib/lastUsed'
import type { LogFormState } from '../../lib/lastUsed'
import { EntryForm } from './EntryForm'

function freshState(): LogFormState {
  const draft = getLogDraft()
  if (draft) return draft

  const lastUsed = getLastUsedPicks()
  const section = lastUsed?.section ?? getUnits()[0]?.section ?? 'Quant'
  const unitId = lastUsed?.unitId ?? getUnits().find((u) => u.section === section)?.id ?? ''

  return {
    source: lastUsed?.source ?? '',
    section,
    unitId,
    questionRef: '',
    difficulty: 'medium',
    result: 'right',
    missReason: null,
    seconds: '',
    takeaway: '',
  }
}

export function NewEntry() {
  const [formKey, setFormKey] = useState(0) // bump to remount EntryForm with a clean slate after save
  const [savedFlash, setSavedFlash] = useState(false)

  useEffect(() => {
    if (!savedFlash) return
    const t = setTimeout(() => setSavedFlash(false), 1500)
    return () => clearTimeout(t)
  }, [savedFlash])

  return (
    <div className="px-4 pt-4">
      <h1 className="text-2xl font-bold">Log a question</h1>
      <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
        Your own source and notes only — never official question text.
      </p>
      {savedFlash && (
        <div className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
          Saved.
        </div>
      )}
      <div className="mt-5">
        <EntryForm
          key={formKey}
          initial={freshState()}
          submitLabel="Save"
          onChange={(state) => setLogDraft(state)}
          onSubmit={async (input) => {
            await logAttempt(input)
            setLastUsedPicks({ source: input.source, section: input.section, unitId: getUnits().find((u) => u.title === input.topic)?.id ?? '' })
            clearLogDraft()
            setSavedFlash(true)
            setFormKey((k) => k + 1)
          }}
        />
      </div>
    </div>
  )
}
