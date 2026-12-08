import { useCallback, useEffect, useState } from 'react'
import {
  Box,
  ChevronRight,
  Compass,
  FileSpreadsheet,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  ShoppingBag,
  Upload,
} from 'lucide-react'
import { routingApi, shipmentsApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type {
  BulkShipmentResponse,
  PublicTrackingResponse,
  RouteResponse,
  ShipmentResponse,
  WaybillVerificationResponse,
} from '../types/api'
import { formatDateTime, formatLabel, formatMoney } from '../utils/format'
import { RouteMap } from './RouteMap'
import { Banner, EmptyState, KeyValueGrid, StatusPill } from './ui'

type ShipmentsTab = 'list' | 'track' | 'bulk' | 'route'

const ROUTE_PRESETS = [
  { label: 'Lekki → Ikeja', oLat: '6.4474', oLon: '3.4723', dLat: '6.6018', dLon: '3.3515' },
  { label: 'Lagos → Ibadan', oLat: '6.5244', oLon: '3.3792', dLat: '7.3775', dLon: '3.9470' },
  { label: 'Lagos → Abuja', oLat: '6.5244', oLon: '3.3792', dLat: '9.0765', dLon: '7.3986' },
]

const MILESTONE_ORDER = ['requested', 'pickup_scheduled', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered']

const CSV_TEMPLATE =
  'quote_id,origin_zone,destination_zone,delivery_tier,package_weight_kg,pickup_address,destination_address,recipient_name,recipient_phone,package_category\n'

export function ShipmentsScreen({
  onBook,
  onRequireAuth,
  refreshTrigger,
  initialTab,
}: {
  onBook: () => void
  onRequireAuth: () => void
  refreshTrigger: number
  initialTab?: ShipmentsTab
}) {
  const { user, organizations, activeOrgId, setActiveOrgId } = useAuth()
  const [tab, setTab] = useState<ShipmentsTab>(initialTab ?? (user ? 'list' : 'track'))
  const [pickTarget, setPickTarget] = useState<'origin' | 'destination'>('origin')

  // List & Detail
  const [shipments, setShipments] = useState<ShipmentResponse[]>([])
  const [selectedShipment, setSelectedShipment] = useState<ShipmentResponse | null>(null)
  const [listBusy, setListBusy] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  // Public tracking & waybill
  const [trackingQuery, setTrackingQuery] = useState('')
  const [trackingResult, setTrackingResult] = useState<PublicTrackingResponse | null>(null)
  const [waybillQuery, setWaybillQuery] = useState('')
  const [waybillResult, setWaybillResult] = useState<WaybillVerificationResponse | null>(null)
  const [trackError, setTrackError] = useState<string | null>(null)
  const [trackBusy, setTrackBusy] = useState(false)

  // Bulk CSV
  const [csvText, setCsvText] = useState(CSV_TEMPLATE)
  const [bulkResult, setBulkResult] = useState<BulkShipmentResponse | null>(null)
  const [bulkError, setBulkError] = useState<string | null>(null)
  const [bulkBusy, setBulkBusy] = useState(false)

  // OSRM route
  const [originLat, setOriginLat] = useState('6.5244')
  const [originLon, setOriginLon] = useState('3.3792')
  const [destLat, setDestLat] = useState('7.3775')
  const [destLon, setDestLon] = useState('3.9470')
  const [routeResult, setRouteResult] = useState<RouteResponse | null>(null)
  const [routeError, setRouteError] = useState<string | null>(null)
  const [routeBusy, setRouteBusy] = useState(false)

  const orgId = activeOrgId || organizations[0]?.id || ''

  const loadShipments = useCallback(async () => {
    if (!user || !orgId) {
      setShipments([])
      return
    }
    setListBusy(true)
    setListError(null)
    try {
      const data = await shipmentsApi.list({ organization_id: orgId, limit: 50, offset: 0 })
      setShipments(data)
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Unable to load shipments')
    } finally {
      setListBusy(false)
    }
  }, [user, orgId])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadShipments()
    })
    return () => {
      cancelled = true
    }
  }, [loadShipments, refreshTrigger])

  const inspectShipment = async (shipmentId: string) => {
    setListError(null)
    try {
      const detail = await shipmentsApi.get(shipmentId)
      setSelectedShipment(detail)
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Unable to load shipment detail')
    }
  }

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!trackingQuery.trim()) return
    setTrackBusy(true)
    setTrackError(null)
    setTrackingResult(null)
    try {
      setTrackingResult(await shipmentsApi.track(trackingQuery))
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Tracking number not found')
    } finally {
      setTrackBusy(false)
    }
  }

  const handleVerifyWaybill = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!waybillQuery.trim()) return
    setTrackBusy(true)
    setTrackError(null)
    setWaybillResult(null)
    try {
      setWaybillResult(await shipmentsApi.verifyWaybill(waybillQuery))
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Waybill verification failed')
    } finally {
      setTrackBusy(false)
    }
  }

  const handleCsvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const text = await file.text()
    setCsvText(text)
  }

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!orgId) {
      setBulkError('Select an organization first.')
      return
    }
    setBulkBusy(true)
    setBulkError(null)
    setBulkResult(null)
    try {
      const res = await shipmentsApi.bulkCsv(orgId, csvText)
      setBulkResult(res)
      void loadShipments()
    } catch (err) {
      setBulkError(err instanceof Error ? err.message : 'Bulk CSV upload failed')
    } finally {
      setBulkBusy(false)
    }
  }

  const handleRouteEstimate = async (e: React.FormEvent) => {
    e.preventDefault()
    setRouteBusy(true)
    setRouteError(null)
    setRouteResult(null)
    try {
      const res = await routingApi.route({
        origin_lat: Number(originLat),
        origin_lon: Number(originLon),
        destination_lat: Number(destLat),
        destination_lon: Number(destLon),
      })
      setRouteResult(res)
    } catch (err) {
      setRouteError(err instanceof Error ? err.message : 'Routing service unavailable')
    } finally {
      setRouteBusy(false)
    }
  }

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">SHIPMENTS &amp; LOGISTICS</p>
          <h1>Shipments &amp; Tracking</h1>
        </div>
        <div className="inline-actions">
          {user && organizations.length > 0 && (
            <select
              className="compact-select"
              value={orgId}
              onChange={(e) => setActiveOrgId(e.target.value)}
              aria-label="Active organization"
            >
              {organizations.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
          <button className="primary-button" onClick={onBook}>
            <ShoppingBag size={16} /> Quote &amp; book
          </button>
        </div>
      </div>

      <div className="subtabs" role="tablist">
        <button className={tab === 'list' ? 'subtab active' : 'subtab'} onClick={() => setTab('list')}>
          <Box size={14} /> Organization shipments
        </button>
        <button className={tab === 'track' ? 'subtab active' : 'subtab'} onClick={() => setTab('track')}>
          <Search size={14} /> Public tracking &amp; QR
        </button>
        <button className={tab === 'bulk' ? 'subtab active' : 'subtab'} onClick={() => setTab('bulk')}>
          <FileSpreadsheet size={14} /> Bulk CSV
        </button>
        <button className={tab === 'route' ? 'subtab active' : 'subtab'} onClick={() => setTab('route')}>
          <Compass size={14} /> Route &amp; Map
        </button>
      </div>

      {tab === 'list' && (
        <div>
          {!user ? (
            <EmptyState
              icon={<Box size={24} />}
              title="Sign in to view organization shipments"
              description="Shipment bookings belong to an organization. Sign in or use Public tracking & QR without an account."
              action={
                <button className="primary-button" onClick={onRequireAuth}>
                  Sign in
                </button>
              }
            />
          ) : !orgId ? (
            <EmptyState
              icon={<Box size={24} />}
              title="No organization membership found"
              description="Create an organization in Verification > Organizations & Staff, or start a booking to create one."
              action={
                <button className="primary-button" onClick={onBook}>
                  Quote &amp; book
                </button>
              }
            />
          ) : (
            <>
              <div className="toolbar-row">
                <span className="muted-caption">{shipments.length} shipment(s) loaded</span>
                <button className="outline-button small" onClick={loadShipments} disabled={listBusy}>
                  <RefreshCw size={13} /> {listBusy ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
              {listError && <Banner tone="error" message={listError} />}
              {shipments.length === 0 ? (
                <EmptyState
                  icon={<Box size={24} />}
                  title="No shipments for this organization"
                  description="Calculate an approved quote and confirm a booking to generate a tracking number and waybill."
                  action={
                    <button className="primary-button" onClick={onBook}>
                      Create first shipment
                    </button>
                  }
                />
              ) : (
                <div className="trips-table">
                  {shipments.map((s) => (
                    <article
                      className={`trip-row interactive ${selectedShipment?.id === s.id ? 'selected' : ''}`}
                      key={s.id}
                      onClick={() => void inspectShipment(s.id)}
                    >
                      <div className="route-marker">
                        <span />
                        <i />
                      </div>
                      <div className="trip-route">
                        <strong>{s.tracking_number}</strong>
                        <small>
                          <MapPin size={13} /> Waybill {s.waybill_number} · QR {s.qr_verification_code.slice(0, 12)}…
                        </small>
                      </div>
                      <div className="trip-meta">
                        <StatusPill status={s.status} />
                        <small>{formatDateTime(s.created_at)}</small>
                      </div>
                      <strong>{formatMoney(s.amount_minor, s.currency)}</strong>
                      <ChevronRight size={18} />
                    </article>
                  ))}
                </div>
              )}

              {selectedShipment && (
                <div className="detail-card">
                  <div className="detail-card-head">
                    <div>
                      <p className="eyebrow">SHIPMENT DETAIL</p>
                      <h3>{selectedShipment.tracking_number}</h3>
                    </div>
                    <StatusPill status={selectedShipment.status} />
                  </div>
                  <KeyValueGrid
                    items={[
                      { label: 'Waybill', value: selectedShipment.waybill_number },
                      { label: 'QR Code', value: <code>{selectedShipment.qr_verification_code}</code> },
                      { label: 'Fare', value: formatMoney(selectedShipment.amount_minor, selectedShipment.currency) },
                      { label: 'Created', value: formatDateTime(selectedShipment.created_at) },
                    ]}
                  />
                  <div className="timeline-list">
                    <h4>Status timeline</h4>
                    {selectedShipment.events.map((ev, idx) => (
                      <div key={`${ev.status}-${idx}`} className="timeline-row">
                        <StatusPill status={ev.status} />
                        <span>{ev.note ?? 'Recorded event'}</span>
                        <small>{formatDateTime(ev.created_at)}</small>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'track' && (
        <div className="split-grid">
          <div className="subpanel">
            <p className="eyebrow">PUBLIC TRACKING</p>
            <h3>Track by tracking number</h3>
            <form onSubmit={handleTrack} className="stack-form">
              <div className="field">
                <Search size={16} />
                <input
                  required
                  value={trackingQuery}
                  onChange={(e) => setTrackingQuery(e.target.value)}
                  placeholder="DGO-..."
                />
              </div>
              <button type="submit" className="primary-button" disabled={trackBusy}>
                {trackBusy ? 'Searching...' : 'Look up tracking'}
              </button>
            </form>
            {trackingResult && (
              <div className="detail-card" style={{ marginTop: 14 }}>
                <div className="detail-card-head">
                  <strong>{trackingResult.tracking_number}</strong>
                  <StatusPill status={trackingResult.status} />
                </div>
                <div className="milestone-bar">
                  {MILESTONE_ORDER.map((step) => {
                    const reached = trackingResult.timeline.some((ev) => ev.status === step)
                    return (
                      <div key={step} className={`milestone-step ${reached ? 'reached' : ''}`}>
                        <span className="milestone-dot" />
                        <small>{step.replaceAll('_', ' ')}</small>
                      </div>
                    )
                  })}
                </div>
                <div className="timeline-list">
                  {trackingResult.timeline.map((ev, i) => (
                    <div key={`${ev.status}-${i}`} className="timeline-row">
                      <StatusPill status={ev.status} />
                      <small>{formatDateTime(ev.created_at)}</small>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="subpanel">
            <p className="eyebrow">WAYBILL QR VERIFICATION</p>
            <h3>Verify waybill code</h3>
            <form onSubmit={handleVerifyWaybill} className="stack-form">
              <div className="field">
                <QrCode size={16} />
                <input
                  required
                  value={waybillQuery}
                  onChange={(e) => setWaybillQuery(e.target.value)}
                  placeholder="Paste qr_verification_code"
                />
              </div>
              <button type="submit" className="outline-button" disabled={trackBusy}>
                Verify QR token
              </button>
            </form>
            {waybillResult && (
              <div className="detail-card" style={{ marginTop: 14 }}>
                <KeyValueGrid
                  items={[
                    { label: 'Valid', value: waybillResult.valid ? 'Yes' : 'No' },
                    { label: 'Waybill', value: waybillResult.waybill_number },
                    { label: 'Tracking', value: waybillResult.tracking_number },
                    { label: 'Status', value: <StatusPill status={waybillResult.status} /> },
                  ]}
                />
              </div>
            )}
          </div>

          {trackError && (
            <div style={{ gridColumn: '1 / -1' }}>
              <Banner tone="error" message={trackError} />
            </div>
          )}
        </div>
      )}

      {tab === 'bulk' && (
        <div className="subpanel">
          {!user ? (
            <EmptyState
              icon={<FileSpreadsheet size={24} />}
              title="Sign in for bulk CSV dispatch"
              description="Bulk shipment booking validates up to 500 quote-backed rows (max 2 MB) for your active organization."
              action={
                <button className="primary-button" onClick={onRequireAuth}>
                  Sign in
                </button>
              }
            />
          ) : (
            <form onSubmit={handleBulkSubmit} className="stack-form">
              <div className="toolbar-row">
                <div>
                  <p className="eyebrow">B2B BULK DISPATCH</p>
                  <h3>Upload up to 500 shipment rows</h3>
                </div>
                <label className="outline-button small file-pill">
                  <Upload size={14} /> Load CSV file
                  <input type="file" accept=".csv,text/csv" onChange={handleCsvFile} hidden />
                </label>
              </div>
              {bulkError && <Banner tone="error" message={bulkError} />}
              <textarea
                className="textarea-field mono"
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
              />
              <button type="submit" className="primary-button" disabled={bulkBusy || !orgId}>
                {bulkBusy ? 'Processing CSV...' : 'Submit bulk shipments'}
              </button>
              {bulkResult && (
                <div className="detail-card">
                  <KeyValueGrid
                    items={[
                      { label: 'Total rows', value: bulkResult.total_rows },
                      { label: 'Created', value: bulkResult.created },
                      { label: 'Failed', value: bulkResult.failed },
                    ]}
                  />
                  <div className="simple-list">
                    {bulkResult.results.map((r) => (
                      <div key={r.row} className="simple-row">
                        <span>Row {r.row}</span>
                        <StatusPill status={r.status === 'created' ? 'active' : 'failed'} label={r.status} />
                        <span>{r.tracking_number ?? r.message}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      )}

      {tab === 'route' && (
        <div className="split-grid">
          <div className="subpanel stack-form">
            <div className="toolbar-row" style={{ marginBottom: 4 }}>
              <div>
                <p className="eyebrow">INTERACTIVE OPENSTREETMAP</p>
                <h3>Click map to place pins</h3>
              </div>
              <div className="inline-actions">
                <button
                  type="button"
                  className={pickTarget === 'origin' ? 'primary-button small' : 'outline-button small'}
                  onClick={() => setPickTarget('origin')}
                >
                  Set A (Origin)
                </button>
                <button
                  type="button"
                  className={pickTarget === 'destination' ? 'primary-button small' : 'outline-button small'}
                  onClick={() => setPickTarget('destination')}
                >
                  Set B (Dest)
                </button>
              </div>
            </div>

            <div className="inline-actions">
              {ROUTE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="outline-button small"
                  onClick={() => {
                    setOriginLat(preset.oLat)
                    setOriginLon(preset.oLon)
                    setDestLat(preset.dLat)
                    setDestLon(preset.dLon)
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <RouteMap
              origin={{ lat: Number(originLat), lon: Number(originLon) }}
              destination={{ lat: Number(destLat), lon: Number(destLon) }}
              pickTarget={pickTarget}
              onSelectPoint={(target, lat, lon) => {
                if (target === 'origin') {
                  setOriginLat(String(lat))
                  setOriginLon(String(lon))
                } else {
                  setDestLat(String(lat))
                  setDestLon(String(lon))
                }
              }}
            />
            <p className="muted-caption">
              Map tiles &copy; OpenStreetMap contributors ({formatLabel('openstreetmap')}).
            </p>
          </div>

          <form onSubmit={handleRouteEstimate} className="subpanel stack-form">
            <p className="eyebrow">SELF-HOSTED OSRM</p>
            <h3>Road distance &amp; duration</h3>
            {routeError && <Banner tone="error" message={routeError} />}
            <div className="form-grid-2">
              <label>
                Origin latitude (A)
                <div className="field">
                  <input value={originLat} onChange={(e) => setOriginLat(e.target.value)} required />
                </div>
              </label>
              <label>
                Origin longitude (A)
                <div className="field">
                  <input value={originLon} onChange={(e) => setOriginLon(e.target.value)} required />
                </div>
              </label>
              <label>
                Destination latitude (B)
                <div className="field">
                  <input value={destLat} onChange={(e) => setDestLat(e.target.value)} required />
                </div>
              </label>
              <label>
                Destination longitude (B)
                <div className="field">
                  <input value={destLon} onChange={(e) => setDestLon(e.target.value)} required />
                </div>
              </label>
            </div>
            {user ? (
              <button type="submit" className="primary-button" disabled={routeBusy}>
                {routeBusy ? 'Querying OSRM...' : 'Query OSRM road route'}
              </button>
            ) : (
              <div className="callout-box">
                <span>Sign in to query `/api/v1/routing/route` for road distance and drive duration.</span>
                <button type="button" className="primary-button small" onClick={onRequireAuth}>
                  Sign in
                </button>
              </div>
            )}
            {routeResult && (
              <div className="detail-card">
                <KeyValueGrid
                  items={[
                    { label: 'Road distance', value: `${(routeResult.distance_meters / 1000).toFixed(2)} km` },
                    { label: 'Estimated drive time', value: `${Math.round(routeResult.duration_seconds / 60)} min` },
                    { label: 'Attribution', value: 'Map data © OpenStreetMap contributors' },
                  ]}
                />
              </div>
            )}
            <p className="muted-caption">
              Requires `OSRM_BASE_URL` pointing to a preprocessed regional OSRM server.
            </p>
          </form>
        </div>
      )}
    </section>
  )
}
