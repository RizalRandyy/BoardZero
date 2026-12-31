import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { startAnalytics } from '../analytics/analytics.ts'
import { applyPreferences, usePreferences } from '../stores/preferences.ts'
import '../styles/index.css'
import { keepSession } from '../stores/session.ts'
import { App } from './App.tsx'

applyPreferences(usePreferences.getState())
usePreferences.subscribe(applyPreferences)

keepSession()
startAnalytics()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
