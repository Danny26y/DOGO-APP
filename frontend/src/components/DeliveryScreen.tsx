import { useCallback, useEffect, useState } from 'react'
import { Bike, Check, Navigation, Power, RefreshCw, Truck, XCircle } from 'lucide-react'
import { deliveryApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type {
  AgentDashboardResponse,
  AgentType,
  AssignmentResponse,
  DeliveryAgentResponse,
  ProofMethod,
} from '../types/api'
import { formatDateTime } from '../utils/format'
import { Banner, EmptyState, KeyValueGrid, StatusPill } from './ui'

const DRIVER_STATUSES = ['pickup_scheduled', 'picked_up', 'in_transit', 'exception'] as const
const RIDER_STATUSES = ['out_for_delivery', 'delivered', 'exception'] as const

export function DeliveryScreen({ onRequireAuth }: { onRequireAuth: () => void }) {
  const { user } = useAuth()
  const [profiles, setProfiles] = useState<DeliveryAgentResponse[]>([])
  const [selectedType, setSelectedType] = useState<AgentType>('rider')
  const [dashboard, setDashboard] = useState<AgentDashboardResponse | null>(null)
  const [assignments, setAssignments] = useState<AssignmentResponse[]>([])
  const [includeHistory, setIncludeHistory] = useState(false)

  const [responseNote, setResponseNote] = useState('')
  const [eventTargetId, setEventTargetId] = useState<string | null>(null)
  const [eventStatus, setEventStatus] = useState('out_for_delivery')
  const [eventNote, setEventNote] = useState('')
  const [proofMethod, setProofMethod] = useState<ProofMethod>('otp')
  const [proofRef, setProofRef] = useState('')

  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadDelivery = useCallback(async () => {
    if (!user) return
    setBusy(true)
    setError(null)
    try {
      const profs = await deliveryApi.myProfiles()
      setProfiles(profs)
      const activeProf = profs.find((p) => p.agent_type === selectedType && p.status === 'active') ??
        profs.find((p) => p.status === 'active')
      if (activeProf) {
        const [dash, list] = await Promise.all([
          deliveryApi.dashboard(activeProf.agent_type as AgentType),
          deliveryApi.listAssignments({ include_history: includeHistory }),
        ])
        setDashboard(dash)
        setAssignments(list)
      } else {
        setDashboard(null)
        setAssignments([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load delivery profile')
    } finally {
      setBusy(false)
    }
  }, [user, selectedType, includeHistory])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadDelivery()
    })
    return () => {
      cancelled = true
    }
  }, [loadDelivery])

  if (!user) {
    return (
      <section className="content-panel panel">
        <div className="page-title-row">
          <div>
            <p className="eyebrow">RIDER &amp; DRIVER PORTAL</p>
            <h1>Delivery Operations</h1>
          </div>
        </div>
        <EmptyState
          icon={<Bike size={24} />}
          title="Sign in to access Rider & Driver operations"
          description="Apply as a rider or driver, manage online/offline availability, and record shipment delivery milestones."
          action={
            <button className="primary-button" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </section>
    )
  }

  const handleApply = async (type: AgentType) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await deliveryApi.apply(type)
      setNotice(`Application submitted for ${type}. A platform administrator must activate your profile.`)
      await loadDelivery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit application')
    } finally {
      setBusy(false)
    }
  }

  const handleToggleAvailability = async (agent: DeliveryAgentResponse) => {
    const next = agent.availability_status === 'online' ? 'offline' : 'online'
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await deliveryApi.setAvailability(agent.agent_type as AgentType, next)
      setNotice(`Availability updated to ${next}.`)
      await loadDelivery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change availability')
    } finally {
      setBusy(false)
    }
  }

  const handleRespond = async (assignmentId: string, status: 'accepted' | 'declined') => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await deliveryApi.respondAssignment(assignmentId, status, responseNote)
      setResponseNote('')
      setNotice(`Assignment ${status}.`)
      await loadDelivery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to respond to assignment')
    } finally {
      setBusy(false)
    }
  }

  const handleRecordEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!eventTargetId) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await deliveryApi.createEvent(eventTargetId, {
        status: eventStatus,
        note: eventNote,
        proof_method: eventStatus === 'delivered' ? proofMethod : undefined,
        proof_reference: eventStatus === 'delivered' ? proofRef : undefined,
      })
      setEventTargetId(null)
      setEventNote('')
      setProofRef('')
      setNotice(`Shipment milestone recorded: ${eventStatus.replaceAll('_', ' ')}.`)
      await loadDelivery()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record shipment event')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">FLEET OPERATIONS</p>
          <h1>Rider &amp; Driver Portal</h1>
        </div>
        <button className="outline-button" onClick={loadDelivery} disabled={busy}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <Banner tone="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner tone="success" message={notice} onDismiss={() => setNotice(null)} />}

      {(!user.full_name || !user.phone) && (
        <Banner
          tone="info"
          message="Complete your full name and phone number in Verification > Profile & Email before applying as a rider or driver."
        />
      )}

      <div className="split-grid" style={{ marginTop: 14 }}>
        <div className="subpanel">
          <p className="eyebrow">MY PROFILES</p>
          <h3>Rider &amp; driver status</h3>
          <div className="inline-actions" style={{ marginBottom: 12 }}>
            {!profiles.some((p) => p.agent_type === 'rider') && (
              <button className="primary-button small" onClick={() => void handleApply('rider')} disabled={busy}>
                <Bike size={14} /> Apply as Rider
              </button>
            )}
            {!profiles.some((p) => p.agent_type === 'driver') && (
              <button className="outline-button small" onClick={() => void handleApply('driver')} disabled={busy}>
                <Truck size={14} /> Apply as Driver
              </button>
            )}
          </div>

          {profiles.length === 0 ? (
            <p className="muted-caption">No delivery applications submitted yet.</p>
          ) : (
            <div className="stack-list">
              {profiles.map((p) => (
                <div key={p.id} className="detail-card">
                  <div className="detail-card-head">
                    <div>
                      <strong style={{ textTransform: 'capitalize' }}>{p.agent_type}</strong>
                      <small className="muted-caption" style={{ display: 'block' }}>
                        Applied {formatDateTime(p.created_at)}
                      </small>
                    </div>
                    <div className="pill-group">
                      <StatusPill status={p.status} />
                      <StatusPill status={p.availability_status} />
                    </div>
                  </div>
                  {p.status === 'active' && (
                    <div className="inline-actions" style={{ marginTop: 10 }}>
                      <button
                        className={p.availability_status === 'online' ? 'outline-button small' : 'primary-button small'}
                        onClick={() => void handleToggleAvailability(p)}
                        disabled={busy || p.availability_status === 'busy'}
                      >
                        <Power size={13} />
                        {p.availability_status === 'online'
                          ? 'Go offline'
                          : p.availability_status === 'busy'
                            ? 'Busy on assignment'
                            : 'Go online'}
                      </button>
                      <button
                        className="outline-button small"
                        onClick={() => setSelectedType(p.agent_type as AgentType)}
                      >
                        View dashboard
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="subpanel">
          <div className="toolbar-row">
            <div>
              <p className="eyebrow">ASSIGNMENTS</p>
              <h3>Active &amp; queued jobs</h3>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={includeHistory}
                onChange={(e) => setIncludeHistory(e.target.checked)}
              />
              <span>Show history</span>
            </label>
          </div>

          {dashboard && (
            <div className="stats-grid" style={{ marginBottom: 12 }}>
              <div className="stat-card">
                <span>Role</span>
                <strong style={{ textTransform: 'capitalize' }}>{dashboard.agent.agent_type}</strong>
              </div>
              <div className="stat-card">
                <span>Current jobs</span>
                <strong>{dashboard.current_assignment_count}</strong>
              </div>
            </div>
          )}

          {assignments.length === 0 ? (
            <EmptyState
              icon={<Navigation size={22} />}
              title="No assignments found"
              description="Active online riders and drivers receive manual dispatch offers from platform operations."
            />
          ) : (
            <div className="stack-list">
              {assignments.map((a) => {
                const allowedEvents = a.agent_type === 'driver' ? DRIVER_STATUSES : RIDER_STATUSES
                return (
                  <article key={a.id} className="detail-card">
                    <div className="detail-card-head">
                      <div>
                        <p className="eyebrow">{a.tracking_number}</p>
                        <strong>
                          {a.origin_zone} → {a.destination_zone}
                        </strong>
                      </div>
                      <div className="pill-group">
                        <StatusPill status={a.status} />
                        <StatusPill status={a.shipment_status} label={`Shipment: ${a.shipment_status}`} />
                      </div>
                    </div>

                    <KeyValueGrid
                      items={[
                        { label: 'Pickup', value: a.pickup_address },
                        { label: 'Destination', value: a.destination_address },
                        { label: 'Recipient', value: `${a.recipient_name} (${a.recipient_phone})` },
                        { label: 'Assigned', value: formatDateTime(a.assigned_at) },
                      ]}
                    />

                    {a.is_current && a.status === 'assigned' && (
                      <div className="stack-form" style={{ marginTop: 10 }}>
                        <div className="field">
                          <input
                            value={responseNote}
                            onChange={(e) => setResponseNote(e.target.value)}
                            placeholder="Optional response note..."
                          />
                        </div>
                        <div className="inline-actions">
                          <button
                            className="primary-button small"
                            onClick={() => void handleRespond(a.id, 'accepted')}
                            disabled={busy}
                          >
                            <Check size={14} /> Accept job
                          </button>
                          <button
                            className="outline-button small danger"
                            onClick={() => void handleRespond(a.id, 'declined')}
                            disabled={busy}
                          >
                            <XCircle size={14} /> Decline
                          </button>
                        </div>
                      </div>
                    )}

                    {a.is_current && a.status === 'accepted' && (
                      <div style={{ marginTop: 10 }}>
                        <button
                          className="primary-button small"
                          onClick={() => {
                            setEventTargetId(eventTargetId === a.id ? null : a.id)
                            setEventStatus(allowedEvents[0])
                          }}
                        >
                          Record shipment progress
                        </button>

                        {eventTargetId === a.id && (
                          <form onSubmit={handleRecordEvent} className="stack-form" style={{ marginTop: 10 }}>
                            <label>
                              Next status ({a.agent_type} permissions)
                              <div className="field">
                                <select value={eventStatus} onChange={(e) => setEventStatus(e.target.value)}>
                                  {allowedEvents.map((st) => (
                                    <option key={st} value={st}>
                                      {st}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </label>
                            <label>
                              Note (optional)
                              <div className="field">
                                <input value={eventNote} onChange={(e) => setEventNote(e.target.value)} />
                              </div>
                            </label>
                            {eventStatus === 'delivered' && (
                              <div className="form-grid-2">
                                <label>
                                  Proof method
                                  <div className="field">
                                    <select
                                      value={proofMethod}
                                      onChange={(e) => setProofMethod(e.target.value as ProofMethod)}
                                    >
                                      <option value="otp">OTP</option>
                                      <option value="photo">Photo</option>
                                      <option value="signature">Signature</option>
                                    </select>
                                  </div>
                                </label>
                                <label>
                                  Proof reference
                                  <div className="field">
                                    <input
                                      required
                                      value={proofRef}
                                      onChange={(e) => setProofRef(e.target.value)}
                                      placeholder="OTP code / photo ID / sig ref"
                                    />
                                  </div>
                                </label>
                              </div>
                            )}
                            <button type="submit" className="primary-button small" disabled={busy}>
                              Submit milestone
                            </button>
                          </form>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
