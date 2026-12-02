interface ConfirmDialogProps {
  open: boolean
  title: string
  description: string
  confirmLabel: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl dark:bg-neutral-900">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">{description}</p>
        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={onConfirm}
            className={`min-h-11 rounded-xl px-4 py-2.5 text-sm font-semibold text-white ${
              danger ? 'bg-red-600' : 'bg-indigo-600'
            }`}
          >
            {confirmLabel}
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-11 rounded-xl px-4 py-2.5 text-sm font-medium text-neutral-700 dark:text-neutral-300"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
