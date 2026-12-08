import { useEffect, useState } from 'react'
import {
  Bell,
  CircleHelp,
  LogOut,
  Menu,
  Navigation,
  UserRound,
  X,
} from 'lucide-react'
import './App.css'
import { AdminScreen } from './components/AdminScreen'
import { AuthModal } from './components/AuthModal'
import { BookingModal } from './components/BookingModal'
import { DeliveryScreen } from './components/DeliveryScreen'
import { HelpScreen } from './components/HelpScreen'
import { HomeScreen } from './components/HomeScreen'
import type { AppScreen } from './components/HomeScreen'
import { MarketplaceScreen } from './components/MarketplaceScreen'
import { MerchantScreen } from './components/MerchantScreen'
import { ShipmentsScreen } from './components/ShipmentsScreen'
import { Banner } from './components/ui'
import { VerificationScreen } from './components/VerificationScreen'
import { useAuth } from './context/authContextValue'

const NAV_ITEMS: AppScreen[] = [
  'Home',
  'Shipments',
  'Marketplace',
  'Verification',
  'Merchant',
  'Delivery',
  'Admin',
  'Help',
]

function App() {
  const { user, loading, logout } = useAuth()
  const [screen, setScreen] = useState<AppScreen>(() => {
    const params = new URLSearchParams(window.location.search)
    return params.get('payment_return') ? 'Marketplace' : 'Home'
  })
  const [paymentBanner, setPaymentBanner] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search)
    if (!params.get('payment_return')) return null
    const orderId = params.get('order_id')
    return orderId
      ? `Returned from Paystack checkout for order #${orderId.slice(0, 8)}. Payment confirmation is finalized only after the signed server webhook arrives.`
      : 'Returned from Paystack checkout. Payment confirmation is finalized asynchronously via signed server webhook.'
  })
  const [authOpen, setAuthOpen] = useState(false)
  const [bookingOpen, setBookingOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [shipmentRefresh, setShipmentRefresh] = useState(0)
  const [shipmentsTab, setShipmentsTab] = useState<'list' | 'track' | 'bulk' | 'route' | undefined>(undefined)

  useEffect(() => {
    if (window.location.search.includes('payment_return=')) {
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [])

  const navigate = (next: AppScreen) => {
    if (next !== 'Shipments') setShipmentsTab(undefined)
    setScreen(next)
    setMobileOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => navigate('Home')} aria-label="DOGO home">
          <span className="brand-mark">
            <Navigation size={17} strokeWidth={3} />
          </span>
          <span>DOGO</span>
        </button>

        <nav className="desktop-nav" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item}
              className={screen === item ? 'nav-link active' : 'nav-link'}
              onClick={() => navigate(item)}
            >
              {item}
              {item === 'Help' && <CircleHelp size={13} />}
            </button>
          ))}
        </nav>

        <div className="account-actions">
          <button
            className="icon-button"
            aria-label="System status and help"
            onClick={() => navigate('Help')}
            title="System status & help"
          >
            <Bell size={16} />
          </button>
          <button
            className="icon-button avatar"
            aria-label="Account and verification"
            onClick={() => navigate('Verification')}
            title={user ? user.email : 'Account'}
          >
            <UserRound size={16} />
          </button>
          {loading ? (
            <span className="sign-in muted-pill">...</span>
          ) : user ? (
            <button className="sign-in signed-in" onClick={() => void logout()} title={`Signed in as ${user.email}`}>
              <span className="user-chip-text">{user.full_name || user.email.split('@')[0]}</span>
              <LogOut size={13} />
            </button>
          ) : (
            <button className="sign-in" onClick={() => setAuthOpen(true)}>
              Sign in
            </button>
          )}
          <button className="menu-button" onClick={() => setMobileOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div className="mobile-menu">
          <button className="mobile-close" onClick={() => setMobileOpen(false)} aria-label="Close menu">
            <X />
          </button>
          {NAV_ITEMS.map((item) => (
            <button key={item} onClick={() => navigate(item)}>
              {item}
            </button>
          ))}
          {user ? (
            <button
              onClick={() => {
                setMobileOpen(false)
                void logout()
              }}
            >
              Sign out ({user.email})
            </button>
          ) : (
            <button
              onClick={() => {
                setMobileOpen(false)
                setAuthOpen(true)
              }}
            >
              Sign in
            </button>
          )}
        </div>
      )}

      <main>
        {paymentBanner && (
          <div style={{ marginBottom: 16 }}>
            <Banner tone="info" message={paymentBanner} onDismiss={() => setPaymentBanner(null)} />
          </div>
        )}

        {screen === 'Home' && (
          <HomeScreen
            onBook={() => setBookingOpen(true)}
            onNavigate={navigate}
            onOpenRouteMap={() => {
              setShipmentsTab('route')
              navigate('Shipments')
            }}
          />
        )}
        {screen === 'Shipments' && (
          <ShipmentsScreen
            key={shipmentsTab ?? 'default'}
            initialTab={shipmentsTab}
            onBook={() => setBookingOpen(true)}
            onRequireAuth={() => setAuthOpen(true)}
            refreshTrigger={shipmentRefresh}
          />
        )}
        {screen === 'Marketplace' && <MarketplaceScreen onRequireAuth={() => setAuthOpen(true)} />}
        {screen === 'Verification' && <VerificationScreen onRequireAuth={() => setAuthOpen(true)} />}
        {screen === 'Merchant' && <MerchantScreen onRequireAuth={() => setAuthOpen(true)} />}
        {screen === 'Delivery' && <DeliveryScreen onRequireAuth={() => setAuthOpen(true)} />}
        {screen === 'Admin' && <AdminScreen onRequireAuth={() => setAuthOpen(true)} />}
        {screen === 'Help' && <HelpScreen />}
      </main>

      {bookingOpen && (
        <BookingModal
          onClose={() => setBookingOpen(false)}
          onRequireAuth={() => {
            setBookingOpen(false)
            setAuthOpen(true)
          }}
          onCreated={() => {
            setShipmentRefresh((n) => n + 1)
          }}
        />
      )}

      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
    </div>
  )
}

export default App
