import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Capacitor } from '@capacitor/core'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import './index.css'
import App from './App.jsx'
import { isNativeAppRuntime } from './utils/nativeAppSupport.js'
import { checkForServiceWorkerRelease } from './utils/serviceWorkerRelease.js'
import { initAnalytics } from './utils/analytics.js'

import { HelmetProvider } from 'react-helmet-async'

const enableVercelInsights = !isNativeAppRuntime(Capacitor)
if (enableVercelInsights) initAnalytics()

if (!isNativeAppRuntime(Capacitor) && import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Check for new releases in the background; the updated service worker
  // installs and waits to activate on the next natural navigation/reload
  // instead of forcing a page reload mid-browsing.
  void checkForServiceWorkerRelease({
    serviceWorker: navigator.serviceWorker,
    storage: window.localStorage,
  })
    .catch((error) => {
      console.warn('Service worker release check failed:', error)
    })
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      <App />
      {enableVercelInsights && (
        <>
          <Analytics />
          <SpeedInsights />
        </>
      )}
    </HelmetProvider>
  </StrictMode>,
)
