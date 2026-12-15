import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './AuthContext'
import { EntiteProvider } from './EntiteContext'
import './index.css'

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <EntiteProvider>
          <App />
        </EntiteProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
