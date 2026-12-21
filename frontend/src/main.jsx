import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import './components/install.js'

const reloaded = performance.getEntriesByType('navigation')[0]?.type === 'reload'
// Some browsers restore scroll before React has rendered enough content.
const scrollKey = 'rescuesync:scroll:' + location.pathname + location.search
let refreshPosition = 0
try {
  if (reloaded) refreshPosition = Number(sessionStorage.getItem(scrollKey)) || 0
  sessionStorage.removeItem(scrollKey)
} catch {
  // Native restoration still works when storage is blocked.
}
window.addEventListener('pagehide', () => {
  try {
    sessionStorage.setItem(scrollKey, String(window.scrollY))
  } catch {
    // Storage may be unavailable in private browsing.
  }
})

// A refreshed section link should show the page top and its matching nav state.
if (reloaded && location.hash) {
  history.replaceState(history.state, '', location.pathname + location.search)
}

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App refreshPosition={reloaded ? refreshPosition : null} />
  </BrowserRouter>
)
