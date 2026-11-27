import React from 'react'
import { createRoot } from 'react-dom/client'
import { Inbox } from './ui'
import './style.css'

createRoot(document.getElementById('root')!).render(<React.StrictMode><Inbox /></React.StrictMode>)
