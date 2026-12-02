import { useRef, useState, type ChangeEvent } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, SETTINGS_ID } from '../db/schema'
import type { Settings as SettingsRow } from '../db/types'
import {
  exportAll,
  downloadBackup,
  parseBackup,
  importAll,
  isBackupStale,
  InvalidBackupError,
  type BackupFile,
} from '../lib/backup'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { nowIso, todayYmd } from '../lib/time'
import { addExamScore, deleteExamScore } from '../lib/examScores'

export function Settings() {
  const settings = useLiveQuery(() => db.settings.get(SETTINGS_ID))
  const examScores = useLiveQuery(() => db.examScores.orderBy('examNumber').toArray())
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<BackupFile | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [showExamForm, setShowExamForm] = useState(false)
  const [examForm, setExamForm] = useState({
    date: todayYmd(),
    examNumber: '1',
    total: '',
    quant: '',
    verbal: '',
    dataInsights: '',
  })

  if (!settings) return null

  async function updateSettings(patch: Partial<SettingsRow>) {
    await db.settings.update(SETTINGS_ID, { ...patch, updatedAt: nowIso() })
  }

  async function handleExport() {
    setBusy(true)
    try {
      const file = await exportAll()
      downloadBackup(file)
    } finally {
      setBusy(false)
    }
  }

  function handleFileChosen(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportError(null)
    void file.text().then((text) => {
      try {
        setPendingImport(parseBackup(text))
      } catch (err) {
        setImportError(
          err instanceof InvalidBackupError ? err.message : 'Could not read that file.',
        )
      }
    })
  }

  async function confirmImport() {
    if (!pendingImport) return
    setBusy(true)
    try {
      await importAll(pendingImport)
    } finally {
      setBusy(false)
      setPendingImport(null)
    }
  }

  function moveSection(i: number, dir: -1 | 1) {
    if (!settings) return
    const order = [...settings.sectionOrder]
    const j = i + dir
    if (j < 0 || j >= order.length) return
    ;[order[i], order[j]] = [order[j], order[i]]
    void updateSettings({ sectionOrder: order })
  }

  function openExamForm() {
    setExamForm({
      date: todayYmd(),
      examNumber: String((examScores?.length ?? 0) + 1),
      total: '',
      quant: '',
      verbal: '',
      dataInsights: '',
    })
    setShowExamForm(true)
  }

  async function handleAddExamScore() {
    await addExamScore({
      date: examForm.date,
      examNumber: Number(examForm.examNumber) || 0,
      total: Number(examForm.total) || 0,
      quant: Number(examForm.quant) || 0,
      verbal: Number(examForm.verbal) || 0,
      dataInsights: Number(examForm.dataInsights) || 0,
    })
    setShowExamForm(false)
  }

  const stale = isBackupStale(settings.lastBackupAt)

  return (
    <div className="px-4 pt-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      {stale && (
        <div className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {settings.lastBackupAt
            ? "Your last backup was more than 7 days ago. Export now so you don't lose progress."
            : "You haven't backed up yet. Export your data to keep it safe."}
        </div>
      )}

      <section className="mt-6">
        <label className="block text-sm font-medium" htmlFor="testDate">
          Test date
        </label>
        <input
          id="testDate"
          type="date"
          value={settings.testDate}
          onChange={(e) => void updateSettings({ testDate: e.target.value })}
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        />
      </section>

      <section className="mt-5">
        <label className="block text-sm font-medium" htmlFor="weeklyGoal">
          Weekly goal (hours)
        </label>
        <input
          id="weeklyGoal"
          type="number"
          min={0}
          step={0.5}
          value={settings.weeklyGoalHours}
          onChange={(e) => void updateSettings({ weeklyGoalHours: Number(e.target.value) })}
          className="mt-1 w-full rounded-xl border border-neutral-300 px-3 py-2.5 dark:border-neutral-700 dark:bg-neutral-900"
          style={{ minHeight: 44 }}
        />
      </section>

      <section className="mt-5">
        <span className="block text-sm font-medium">Section order</span>
        <ul className="mt-1 flex flex-col gap-2">
          {settings.sectionOrder.map((section, i) => (
            <li
              key={section}
              className="flex items-center justify-between rounded-xl border border-neutral-300 px-3 py-2 dark:border-neutral-700"
            >
              <span>{section}</span>
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={`Move ${section} up`}
                  onClick={() => moveSection(i, -1)}
                  disabled={i === 0}
                  className="h-11 w-11 rounded-lg text-lg disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Move ${section} down`}
                  onClick={() => moveSection(i, 1)}
                  disabled={i === settings.sectionOrder.length - 1}
                  className="h-11 w-11 rounded-lg text-lg disabled:opacity-30"
                >
                  ↓
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8 border-t border-neutral-200 pt-5 dark:border-neutral-800">
        <h2 className="text-base font-semibold">Exam scores</h2>
        {examScores && examScores.length > 0 && (
          <ul className="mt-2 flex flex-col gap-2">
            {examScores.map((score) => (
              <li
                key={score.id}
                className="flex items-center justify-between rounded-xl border border-neutral-300 px-3 py-2 text-sm dark:border-neutral-700"
              >
                <div>
                  <div className="font-medium">
                    Exam {score.examNumber} — {score.total}
                  </div>
                  <div className="text-xs text-neutral-500 dark:text-neutral-400">
                    {score.date} · Q{score.quant} V{score.verbal} DI{score.dataInsights}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Delete exam ${score.examNumber}`}
                  onClick={() => void deleteExamScore(score.id)}
                  className="h-11 w-11 shrink-0 text-lg text-red-500"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        {showExamForm ? (
          <div className="mt-3 flex flex-col gap-3 rounded-xl border border-neutral-300 p-3 dark:border-neutral-700">
            <div className="grid grid-cols-2 gap-2">
              <label className="text-sm">
                Date
                <input
                  type="date"
                  value={examForm.date}
                  onChange={(e) => setExamForm({ ...examForm, date: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                  style={{ minHeight: 44 }}
                />
              </label>
              <label className="text-sm">
                Exam #
                <input
                  type="number"
                  min={1}
                  value={examForm.examNumber}
                  onChange={(e) => setExamForm({ ...examForm, examNumber: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                  style={{ minHeight: 44 }}
                />
              </label>
            </div>
            <label className="text-sm">
              Total
              <input
                type="number"
                value={examForm.total}
                onChange={(e) => setExamForm({ ...examForm, total: e.target.value })}
                className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                style={{ minHeight: 44 }}
              />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-sm">
                Quant
                <input
                  type="number"
                  value={examForm.quant}
                  onChange={(e) => setExamForm({ ...examForm, quant: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                  style={{ minHeight: 44 }}
                />
              </label>
              <label className="text-sm">
                Verbal
                <input
                  type="number"
                  value={examForm.verbal}
                  onChange={(e) => setExamForm({ ...examForm, verbal: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                  style={{ minHeight: 44 }}
                />
              </label>
              <label className="text-sm">
                DI
                <input
                  type="number"
                  value={examForm.dataInsights}
                  onChange={(e) => setExamForm({ ...examForm, dataInsights: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-neutral-300 px-2 py-2 dark:border-neutral-700 dark:bg-neutral-900"
                  style={{ minHeight: 44 }}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void handleAddExamScore()}
                className="flex-1 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white"
                style={{ minHeight: 44 }}
              >
                Save score
              </button>
              <button
                type="button"
                onClick={() => setShowExamForm(false)}
                className="flex-1 rounded-xl py-2.5 text-sm font-medium text-neutral-500 dark:text-neutral-400"
                style={{ minHeight: 44 }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={openExamForm}
            className="mt-2 w-full rounded-xl border border-neutral-300 py-2.5 text-sm font-medium text-neutral-700 dark:border-neutral-700 dark:text-neutral-300"
            style={{ minHeight: 44 }}
          >
            + Add exam score
          </button>
        )}
      </section>

      <section className="mt-8 border-t border-neutral-200 pt-5 dark:border-neutral-800">
        <h2 className="text-base font-semibold">Backup</h2>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          {settings.lastBackupAt
            ? `Last backed up ${new Date(settings.lastBackupAt).toLocaleString()}`
            : 'Never backed up'}
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExport()}
          className="mt-3 w-full rounded-xl bg-indigo-600 py-3 text-base font-semibold text-white disabled:opacity-50"
          style={{ minHeight: 44 }}
        >
          Export all data
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={handleFileChosen}
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
          className="mt-2 w-full rounded-xl border border-neutral-300 py-3 text-base font-semibold text-neutral-700 disabled:opacity-50 dark:border-neutral-700 dark:text-neutral-300"
          style={{ minHeight: 44 }}
        >
          Import data…
        </button>
        {importError && <p className="mt-2 text-sm text-red-600">{importError}</p>}
      </section>

      <ConfirmDialog
        open={!!pendingImport}
        title="Replace all data?"
        description="Importing this file deletes everything currently on this device — all attempts, progress, cards and settings — and replaces it with the backup's contents. This can't be undone."
        confirmLabel="Replace all data"
        danger
        onConfirm={() => void confirmImport()}
        onCancel={() => setPendingImport(null)}
      />
    </div>
  )
}
