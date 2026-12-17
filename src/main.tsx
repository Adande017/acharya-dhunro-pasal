import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import App from './App'
import { AppUpdateManager } from './components/app-update-manager'
import { CommerceOverlay } from './components/commerce-overlay'
import { initAppUpdater } from './lib/app-updater'
import { initRandomPalette } from './lib/theme'

initRandomPalette()
initAppUpdater()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <CommerceOverlay />
    <AppUpdateManager />
  </StrictMode>,
)
