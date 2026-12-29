import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { startLook } from './look'
import './styles.css'

startLook()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
