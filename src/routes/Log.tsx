import { useState } from 'react'
import { NewEntry } from './log/NewEntry'
import { History } from './log/History'

export function Log() {
  const [tab, setTab] = useState<'new' | 'history'>('new')

  return (
    <div>
      <div className="px-4 pt-6">
        <div className="flex gap-1 rounded-xl bg-neutral-100 p-1 text-sm font-medium dark:bg-neutral-900">
          <button
            type="button"
            onClick={() => setTab('new')}
            className={`flex-1 rounded-lg py-2 ${tab === 'new' ? 'bg-white shadow dark:bg-neutral-800' : 'text-neutral-500 dark:text-neutral-400'}`}
            style={{ minHeight: 44 }}
          >
            New entry
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`flex-1 rounded-lg py-2 ${tab === 'history' ? 'bg-white shadow dark:bg-neutral-800' : 'text-neutral-500 dark:text-neutral-400'}`}
            style={{ minHeight: 44 }}
          >
            History
          </button>
        </div>
      </div>
      {tab === 'new' ? <NewEntry /> : <History />}
    </div>
  )
}
