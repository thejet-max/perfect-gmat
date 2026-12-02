import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { ensureSettings } from './db/schema'
import { refreshAllUnitStatuses } from './lib/unitProgress'
import { registerSW } from 'virtual:pwa-register'

registerSW({ immediate: true })

async function bootstrap() {
  await ensureSettings()
  await refreshAllUnitStatuses()

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void bootstrap()
