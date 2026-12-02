import { format } from 'date-fns'

export function nowIso(): string {
  return new Date().toISOString()
}

/** Today as a local calendar day, YYYY-MM-DD (never UTC-shifted). */
export function todayYmd(): string {
  return format(new Date(), 'yyyy-MM-dd')
}
