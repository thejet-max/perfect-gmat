import { NavLink } from 'react-router-dom'

const tabs = [
  { to: '/', label: 'Learn', icon: '📘' },
  { to: '/review', label: 'Review', icon: '🔁' },
  { to: '/log', label: 'Log', icon: '📝' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
]

export function TabBar() {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 mx-auto flex max-w-lg border-t border-neutral-200 bg-white/95 backdrop-blur dark:border-neutral-800 dark:bg-neutral-950/95"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.to === '/'}
          className={({ isActive }) =>
            `flex flex-1 flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
              isActive
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-neutral-500 dark:text-neutral-400'
            }`
          }
          style={{ minHeight: 44 }}
        >
          <span className="text-xl leading-none">{tab.icon}</span>
          {tab.label}
        </NavLink>
      ))}
    </nav>
  )
}
