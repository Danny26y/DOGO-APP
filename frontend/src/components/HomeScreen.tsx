import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Box,
  Clock3,
  Navigation,
  PackageCheck,
  Search,
  ShoppingBag,
  Store,
} from 'lucide-react'
import { ordersApi, shipmentsApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type { OrderResponse, PublicTrackingResponse, ShipmentResponse } from '../types/api'
import { formatDateTime, formatMoney } from '../utils/format'
import { Banner, StatusPill } from './ui'

export type AppScreen =
  | 'Home'
  | 'Shipments'
  | 'Marketplace'
  | 'Verification'
  | 'Merchant'
  | 'Delivery'
  | 'Admin'
  | 'Help'

export function HomeScreen({
  onBook,
  onNavigate,
  onOpenRouteMap,
}: {
  onBook: () => void
  onNavigate: (screen: AppScreen) => void
  onOpenRouteMap: () => void
}) {
  const { user, activeOrgId, organizations } = useAuth()
  const [recentShipments, setRecentShipments] = useState<ShipmentResponse[]>([])
  const [recentOrders, setRecentOrders] = useState<OrderResponse[]>([])
  const [trackingInput, setTrackingInput] = useState('')
  const [trackingResult, setTrackingResult] = useState<PublicTrackingResponse | null>(null)
  const [trackingError, setTrackingError] = useState<string | null>(null)
  const [trackingBusy, setTrackingBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (!user) {
      queueMicrotask(() => {
        if (!cancelled) {
          setRecentShipments([])
          setRecentOrders([])
        }
      })
      return () => {
        cancelled = true
      }
    }
    const orgId = activeOrgId || organizations[0]?.id
    if (orgId) {
      shipmentsApi
        .list({ organization_id: orgId, limit: 3 })
        .then((items) => {
          if (!cancelled) setRecentShipments(items)
        })
        .catch(() => {
          if (!cancelled) setRecentShipments([])
        })
    }
    ordersApi
      .listOrders()
      .then((items) => {
        if (!cancelled) setRecentOrders(items.slice(0, 3))
      })
      .catch(() => {
        if (!cancelled) setRecentOrders([])
      })
    return () => {
      cancelled = true
    }
  }, [user, activeOrgId, organizations])

  const handleQuickTrack = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!trackingInput.trim()) return
    setTrackingBusy(true)
    setTrackingError(null)
    setTrackingResult(null)
    try {
      const res = await shipmentsApi.track(trackingInput)
      setTrackingResult(res)
    } catch (err) {
      setTrackingError(err instanceof Error ? err.message : 'Tracking number not found')
    } finally {
      setTrackingBusy(false)
    }
  }

  return (
    <>
      <section className="ride-hero panel">
        <div className="section-heading">
          <h1>DOGO Logistics &amp; Mall</h1>
          <p>Quote approved parcel routes, shop storefronts, and track live shipment milestones.</p>
        </div>
      </section>

      <section className="booking-section">
        <div className="booking-card panel">
          <div className="section-heading booking-heading">
            <h2>Where are you shipping today?</h2>
            <p>Calculate zone-based rates, book B2B dispatches, or shop verified merchant stores.</p>
          </div>

          <div className="service-grid">
            <button className="service-card active" onClick={onBook}>
              <span className="service-icon">
                <Navigation size={20} />
              </span>
              <span>Get a fare quote &amp; book</span>
              <span className="service-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
            <button className="service-card" onClick={() => onNavigate('Marketplace')}>
              <span className="service-icon">
                <ShoppingBag size={20} />
              </span>
              <span>Browse DOGO Mall</span>
              <span className="service-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
            <button className="service-card" onClick={onOpenRouteMap}>
              <span className="service-icon">
                <PackageCheck size={20} />
              </span>
              <span>Route map &amp; OSRM</span>
              <span className="service-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
            <button className="service-card" onClick={() => onNavigate('Merchant')}>
              <span className="service-icon">
                <Store size={20} />
              </span>
              <span>Merchant &amp; fleet portals</span>
              <span className="service-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
          </div>
        </div>
      </section>

      <section className="recent-section">
        <div className="quick-track-card panel">
          <form className="quick-track-form" onSubmit={handleQuickTrack}>
            <div className="field" style={{ flex: 1 }}>
              <Search size={16} />
              <input
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="Enter tracking number (e.g. DGO-...)"
                aria-label="Tracking number"
              />
            </div>
            <button type="submit" className="primary-button" disabled={trackingBusy}>
              {trackingBusy ? 'Looking up...' : 'Track parcel'}
            </button>
          </form>
          {trackingError && (
            <div style={{ marginTop: 10 }}>
              <Banner tone="error" message={trackingError} />
            </div>
          )}
          {trackingResult && (
            <div className="track-preview">
              <div className="track-preview-head">
                <strong>{trackingResult.tracking_number}</strong>
                <StatusPill status={trackingResult.status} />
              </div>
              <div className="timeline-compact">
                {trackingResult.timeline.map((ev, idx) => (
                  <span key={`${ev.status}-${idx}`} className="timeline-chip">
                    {ev.status.replaceAll('_', ' ')} · {formatDateTime(ev.created_at)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="recent-section">
        <div className="recent-heading">
          <span>{user ? 'RECENT SHIPMENTS' : 'RECENT ACTIVITY'}</span>
          <button onClick={() => onNavigate('Shipments')}>View shipments</button>
        </div>

        {!user ? (
          <div className="trip-list">
            <button className="recent-trip" onClick={() => onNavigate('Marketplace')}>
              <span className="trip-icon">
                <ShoppingBag size={18} />
              </span>
              <span className="trip-info">
                <strong>Public Marketplace &amp; Storefronts</strong>
                <small>Browse published products and merchant catalogs without signing in</small>
              </span>
              <span className="trip-price">Explore →</span>
            </button>
            <button className="recent-trip" onClick={() => onNavigate('Shipments')}>
              <span className="trip-icon">
                <Clock3 size={18} />
              </span>
              <span className="trip-info">
                <strong>Public Waybill &amp; Tracking Lookup</strong>
                <small>Verify QR codes and follow shipment milestones in real time</small>
              </span>
              <span className="trip-price">Open →</span>
            </button>
          </div>
        ) : (
          <div className="trip-list">
            {recentShipments.map((s) => (
              <button className="recent-trip" key={s.id} onClick={() => onNavigate('Shipments')}>
                <span className="trip-icon">
                  <Box size={18} />
                </span>
                <span className="trip-info">
                  <strong>{s.tracking_number}</strong>
                  <small>
                    Waybill {s.waybill_number} · {formatDateTime(s.created_at)}
                  </small>
                </span>
                <span className="trip-right">
                  <StatusPill status={s.status} />
                  <span className="trip-price">{formatMoney(s.amount_minor, s.currency)}</span>
                </span>
              </button>
            ))}

            {recentOrders.map((o) => (
              <button className="recent-trip" key={o.id} onClick={() => onNavigate('Marketplace')}>
                <span className="trip-icon">
                  <ShoppingBag size={18} />
                </span>
                <span className="trip-info">
                  <strong>Order #{o.id.slice(0, 8)}</strong>
                  <small>
                    {o.items.length} item{o.items.length === 1 ? '' : 's'} · Payment: {o.payment_status}
                  </small>
                </span>
                <span className="trip-right">
                  <StatusPill status={o.status} />
                  <span className="trip-price">{formatMoney(o.subtotal_minor, o.currency)}</span>
                </span>
              </button>
            ))}

            {recentShipments.length === 0 && recentOrders.length === 0 && (
              <div className="recent-trip static">
                <span className="trip-icon">
                  <Box size={18} />
                </span>
                <span className="trip-info">
                  <strong>No shipments or orders yet</strong>
                  <small>Use "Get a fare quote &amp; book" or browse DOGO Mall to create your first activity.</small>
                </span>
              </div>
            )}
          </div>
        )}
      </section>
    </>
  )
}
