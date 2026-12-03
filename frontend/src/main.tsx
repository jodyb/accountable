import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import './theme/fonts'
import { followDevice } from './theme/mode'
import './theme/tokens.css'
import './theme/styles.css'

followDevice()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
