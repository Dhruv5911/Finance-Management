import React, { useState, useEffect, createContext, useContext, useCallback, useRef } from 'react'
import './index.css'
import './App.css'
import './finexy.css'

// Views
import Dashboard from './views/Dashboard'
import ChatView from './views/ChatView'
import Transactions from './views/Transactions'
import Analytics from './views/Analytics'
import BudgetPlanner from './views/BudgetPlanner'
import SavingsGoal from './views/SavingsGoal'
import LoanEMI from './views/LoanEMI'
import Investment from './views/Investment'
import CurrencyConverter from './views/CurrencyConverter'
import AIInsights from './views/AIInsights'

// Components
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import Landing from './screens/Landing'
import AuthScreen from './screens/AuthScreen'
import Toast from './components/Toast'
import UploadModal from './components/UploadModal'

// Context
export const AppContext = createContext(null)

export function useApp() { return useContext(AppContext) }

const VIEWS = [
  { id: 'dashboard', label: 'Dashboard', icon: 'grid' },
  { id: 'chat', label: 'AI Assistant', icon: 'message', badge: 'Ask' },
  { id: 'transactions', label: 'Transactions', icon: 'list' },
  { id: 'analytics', label: 'Analytics', icon: 'trending' },
  { id: 'budget', label: 'Budget Planner', icon: 'wallet' },
  { id: 'goal', label: 'Savings Goal', icon: 'target' },
  { id: 'loan', label: 'Loan / EMI', icon: 'percent' },
  { id: 'investment', label: 'Investment / SIP', icon: 'arrow-up-right' },
  { id: 'converter', label: 'Currency', icon: 'refresh-cw' },
  { id: 'insights', label: 'AI Insights', icon: 'lightbulb' },
]

export default function App() {
  const [screen, setScreen] = useState('landing') // landing | auth | app
  const [activeView, setActiveView] = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [theme, setThemeState] = useState(() => {
    try { return localStorage.getItem('finai-theme') === 'dark' ? 'dark' : 'light' } catch { return 'light' }
  })
  const setTheme = useCallback((t) => {
    setThemeState(t)
    try { localStorage.setItem('finai-theme', t) } catch {}
  }, [])
  const [user, setUser] = useState(null)
  const [toasts, setToasts] = useState([])
  const [uploadOpen, setUploadOpen] = useState(false)
  const [summary, setSummary] = useState({})
  const [transactions, setTransactions] = useState([])
  const [categories, setCategories] = useState({})
  const [monthly, setMonthly] = useState([])
  const [dataSource, setDataSource] = useState('empty')
  const [aiStatus, setAiStatus] = useState('checking')

  const addToast = useCallback((msg, type = 'success') => {
    const id = Date.now()
    setToasts(t => [...t, { id, msg, type }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500)
  }, [])

  const authHeaders = () => {
    try {
      const token = localStorage.getItem('finai_token')
      return token ? { Authorization: `Bearer ${token}` } : {}
    } catch { return {} }
  }

  const refreshData = useCallback(async () => {
    try {
      const headers = authHeaders()
      const [sumRes, txnRes, catRes, monthRes] = await Promise.all([
        fetch('/api/summary', { headers, credentials: 'include' }),
        fetch('/api/transactions', { headers, credentials: 'include' }),
        fetch('/api/categories', { headers, credentials: 'include' }),
        fetch('/api/monthly-summary', { headers, credentials: 'include' }),
      ])
      if (sumRes.ok) { const d = await sumRes.json(); setSummary(d); setDataSource(d.source || 'empty') }
      if (txnRes.ok) { const d = await txnRes.json(); setTransactions(d.transactions || []) }
      if (catRes.ok) { const d = await catRes.json(); setCategories(d.categories || {}) }
      if (monthRes.ok) { const d = await monthRes.json(); setMonthly(d.months || []) }
    } catch {}
  }, [])

  const checkAI = useCallback(async () => {
    try {
      const r = await fetch('/api/status')
      if (r.ok) {
        const d = await r.json()
        setAiStatus(d.gemini_status === 'configured' ? 'connected' : 'fallback')
      }
    } catch { setAiStatus('offline') }
  }, [])

  // Restore a logged-in session after a page refresh or Google OAuth callback
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const isGoogleLogin = params.get('login') === 'google'
    const oauthError = params.get('error')
    if (oauthError) {
      setScreen('auth')
    }

    fetch('/api/me', { headers: authHeaders(), credentials: 'include' })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d?.user) {
          setUser(d.user)
          if (d.user.token) {
            localStorage.setItem('finai_token', d.user.token)
          }
          setScreen('app')
          if (isGoogleLogin) {
            addToast(`Welcome back, ${d.user.name}!`, 'success')
          }
        }
        if (isGoogleLogin) {
          const url = new URL(window.location.href)
          url.searchParams.delete('login')
          window.history.replaceState({}, '', url.pathname + (url.search ? url.search : ''))
        }
      })
      .catch(() => {})
  }, [addToast])

  const logout = useCallback(async () => {
    try { await fetch('/api/logout', { method: 'POST' }) } catch {}
    localStorage.removeItem('finai_token')
    setUser(null)
    setSummary({}); setTransactions([]); setCategories({}); setMonthly([])
    setDataSource('empty')
    setActiveView('dashboard')
    setScreen('landing')
  }, [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    if (screen === 'app') {
      refreshData()
      checkAI()
    }
  }, [screen, refreshData, checkAI])

  const ctx = {
    screen, setScreen,
    activeView, setActiveView,
    sidebarOpen, setSidebarOpen,
    theme, setTheme,
    user, setUser, logout,
    toasts, addToast,
    uploadOpen, setUploadOpen,
    summary, transactions, categories, monthly,
    dataSource, aiStatus,
    refreshData,
    views: VIEWS,
  }

  return (
    <AppContext.Provider value={ctx}>
      {screen === 'landing' && <Landing />}
      {screen === 'auth' && <AuthScreen />}
      {screen === 'app' && <AppShell />}
      <Toast toasts={toasts} />
      {uploadOpen && <UploadModal onClose={() => setUploadOpen(false)} />}
    </AppContext.Provider>
  )
}

function AppShell() {
  const { activeView } = useApp()

  const viewMap = {
    dashboard: <Dashboard />,
    chat: <ChatView />,
    transactions: <Transactions />,
    analytics: <Analytics />,
    budget: <BudgetPlanner />,
    goal: <SavingsGoal />,
    loan: <LoanEMI />,
    investment: <Investment />,
    converter: <CurrencyConverter />,
    insights: <AIInsights />,
  }

  return (
    <div className="app-shell">
      <Sidebar />
      <div className="app-main">
        <Topbar />
        <main className="app-content">
          {viewMap[activeView] || <Dashboard />}
        </main>
      </div>
    </div>
  )
}