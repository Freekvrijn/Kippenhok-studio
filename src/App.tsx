import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AanvragenPage } from './backoffice/AanvragenPage'
import { BeheerPage } from './backoffice/BeheerPage'
import { ControlePage } from './backoffice/ControlePage'
import { LogboekPage } from './backoffice/Logboek'
import { AanvraagPage } from './customer/AanvraagPage'
import { AdviesPage } from './customer/AdviesPage'
import { ConfiguratorPage } from './customer/ConfiguratorPage'
import { OffertePage } from './customer/OffertePage'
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
          {/* Geen startpagina: de opdracht is advies en samenstellen (Freek, 13 december 2026). */}
          <Route index element={<Navigate to="/advies" replace />} />
          <Route path="advies" element={<AdviesPage />} />
          <Route path="samenstellen" element={<ConfiguratorPage />} />
          <Route path="aanvraag" element={<AanvraagPage />} />
          <Route path="offerte/:ref" element={<OffertePage />} />
          <Route path="medewerker" element={<AanvragenPage />} />
          <Route path="medewerker/aanvraag/:ref" element={<ControlePage />} />
          <Route path="medewerker/logboek" element={<LogboekPage />} />
          <Route path="beheer" element={<BeheerPage />} />
          <Route path="testverslag" element={<TestverslagPage />} />
          <Route path="over" element={<OverPage />} />
          <Route path="*" element={<NietGevondenPage />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
