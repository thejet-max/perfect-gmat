import { getSections } from '../content/curriculum'

// Colors are assigned by a section's position (order of first appearance in
// curriculum.json), not by matching specific section names — so a future
// content update that adds/renames sections just picks up the next color.
const PALETTE = [
  'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
  'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  'bg-fuchsia-100 text-fuchsia-700 dark:bg-fuchsia-950 dark:text-fuchsia-300',
  'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
]

export function sectionColorClasses(section: string): string {
  const i = Math.max(0, getSections().indexOf(section))
  return PALETTE[i % PALETTE.length]
}
