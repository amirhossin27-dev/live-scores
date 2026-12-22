import { createRoot } from 'react-dom/client'
import { App } from './App'
import { watchHomeScreenHeight } from './homeScreenHeight'
import './index.css'
import './features/overview/focus.css'
import './features/overview/mobile.css'
createRoot(document.getElementById('root')!).render(<App />)
// Embedded views follow their parent and do not install a service worker.
if ('serviceWorker' in navigator && !new URLSearchParams(location.search).has('embed')) {
 window.addEventListener('load',()=>{navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`,{scope:import.meta.env.BASE_URL}).catch(()=>{})})
}
if (!new URLSearchParams(location.search).has('embed')) watchHomeScreenHeight()
