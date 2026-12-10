import { HashRouter, Route, Routes } from 'react-router-dom'
import { AanvragenPage } from './backoffice/AanvragenPage'
import { BeheerPage } from './backoffice/BeheerPage'
import { StartPage } from './customer/StartPage'
import { NietGevondenPage } from './pages/NietGevondenPage'
import { OverPage } from './pages/OverPage'
import { TestverslagPage } from './pages/TestverslagPage'
import { Layout } from './ui/Layout'

/**
 * HashRouter, omdat GitHub Pages geen terugval kent voor SPA-routes.
 * Een adres ziet er dus uit als /Kippenhok-studio/#/over.
 */
export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<StartPage />} />
          <Route path="medewerker" element={<AanvragenPage />} />
          <Route path="beheer" element={<BeheerPage />} />
          <Route path="testverslag" element={<TestverslagPage />} />
          <Route path="over" element={<OverPage />} />
          <Route path="*" element={<NietGevondenPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
