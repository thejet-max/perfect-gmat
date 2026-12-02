import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { TabBar } from './components/TabBar'
import { Learn } from './routes/Learn'
import { UnitPage } from './routes/Unit'
import { Review } from './routes/Review'
import { Log } from './routes/Log'
import { Drill } from './routes/Drill'
import { Settings } from './routes/Settings'

export default function App() {
  return (
    <HashRouter>
      <div className="mx-auto flex min-h-screen max-w-lg flex-col">
        <main className="flex-1 overflow-y-auto pb-24">
          <Routes>
            <Route path="/" element={<Learn />} />
            <Route path="/units/:unitId" element={<UnitPage />} />
            <Route path="/review" element={<Review />} />
            <Route path="/log" element={<Log />} />
            <Route path="/drill" element={<Drill />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
        <TabBar />
      </div>
    </HashRouter>
  )
}
