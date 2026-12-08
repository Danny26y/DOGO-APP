import { useCallback, useEffect, useState } from 'react'
import {
  Activity,
  CheckCircle2,
  Download,
  FileText,
  Lock,
  PackageCheck,
  Plus,
  RefreshCw,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react'
import { ApiError } from '../api/client'
import { adminApi, pricingApi, shipmentsApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type {
  AuditLogResponse,
  DeliveryAgentResponse,
  DeliveryOperationsDashboardResponse,
  IdentitySubmissionResponse,
  PlatformDashboardResponse,
  PricingRuleResponse,
  ProductResponse,
  ProofMethod,
  ShipmentResponse,
} from '../types/api'
import { formatDateTime, formatMoney } from '../utils/format'
import { Banner, EmptyState, KeyValueGrid, StatusPill } from './ui'

type AdminTab = 'dashboards' | 'pricing' | 'products' | 'identity' | 'dispatch' | 'audit'

export function AdminScreen({ onRequireAuth }: { onRequireAuth: () => void }) {
  const { user } = useAuth()
  const [tab, setTab] = useState<AdminTab>('dashboards')
  const [forbidden, setForbidden] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Dashboards
  const [summary, setSummary] = useState<PlatformDashboardResponse | null>(null)
  const [opsDash, setOpsDash] = useState<DeliveryOperationsDashboardResponse | null>(null)

  // Pricing rules
  const [rules, setRules] = useState<PricingRuleResponse[]>([])
  const [originZone, setOriginZone] = useState('ibadan')
  const [destZone, setDestZone] = useState('lagos')
  const [tier, setTier] = useState('standard')
  const [currency, setCurrency] = useState('NGN')
  const [baseFareMinor, setBaseFareMinor] = useState('120000')
  const [perKgMinor, setPerKgMinor] = useState('5000')

  // Review queues
  const [reviewQueue, setReviewQueue] = useState<ProductResponse[]>([])
  const [submissions, setSubmissions] = useState<IdentitySubmissionResponse[]>([])
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})

  // Fleet & dispatch
  const [agents, setAgents] = useState<DeliveryAgentResponse[]>([])
  const [shipments, setShipments] = useState<ShipmentResponse[]>([])
  const [assignAgentByShipment, setAssignAgentByShipment] = useState<Record<string, string>>({})
  const [statusByShipment, setStatusByShipment] = useState<Record<string, string>>({})
  const [proofMethod, setProofMethod] = useState<ProofMethod>('otp')
  const [proofRef, setProofRef] = useState('')

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<AuditLogResponse[]>([])

  const loadAdminData = useCallback(async () => {
    if (!user) return
    setBusy(true)
    setError(null)
    setForbidden(false)
    try {
      const [sum, ops, rls, queue, subs, ags, ships, logs] = await Promise.all([
        adminApi.dashboardSummary(),
        adminApi.operationsDashboard(),
        pricingApi.listRules(),
        adminApi.productReviewQueue(),
        adminApi.listIdentitySubmissions(),
        adminApi.listDeliveryAgents(),
        shipmentsApi.list({ limit: 50 }),
        adminApi.listAuditLogs({ limit: 50 }),
      ])
      setSummary(sum)
      setOpsDash(ops)
      setRules(rls)
      setReviewQueue(queue)
      setSubmissions(subs)
      setAgents(ags)
      setShipments(ships)
      setAuditLogs(logs)
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setForbidden(true)
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load admin console')
      }
    } finally {
      setBusy(false)
    }
  }, [user])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadAdminData()
    })
    return () => {
      cancelled = true
    }
  }, [loadAdminData])

  if (!user) {
    return (
      <section className="content-panel panel">
        <div className="page-title-row">
          <div>
            <p className="eyebrow">PLATFORM OPERATIONS</p>
            <h1>Admin &amp; Dispatch Console</h1>
          </div>
        </div>
        <EmptyState
          icon={<Lock size={24} />}
          title="Sign in with a platform administrator account"
          description="Platform admin endpoints require an email listed in PLATFORM_ADMIN_EMAILS."
          action={
            <button className="primary-button" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </section>
    )
  }

  if (forbidden) {
    return (
      <section className="content-panel panel">
        <div className="page-title-row">
          <div>
            <p className="eyebrow">PLATFORM OPERATIONS</p>
            <h1>Admin &amp; Dispatch Console</h1>
          </div>
        </div>
        <EmptyState
          icon={<ShieldAlert size={24} />}
          title="Platform administrator access required"
          description={`Signed in as ${user.email}, which is not configured in PLATFORM_ADMIN_EMAILS on the backend.`}
        />
      </section>
    )
  }

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await pricingApi.createRule({
        origin_zone: originZone.trim().toLowerCase(),
        destination_zone: destZone.trim().toLowerCase(),
        delivery_tier: tier.trim().toLowerCase(),
        currency: currency.trim().toUpperCase(),
        base_fare_minor: Number(baseFareMinor),
        per_kg_minor: Number(perKgMinor),
      })
      setNotice('Pricing rule created.')
      await loadAdminData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create pricing rule')
    } finally {
      setBusy(false)
    }
  }

  const handlePublishProduct = async (p: ProductResponse) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await adminApi.publishProduct(p.id, p.organization_id)
      setNotice(`Published "${p.title}".`)
      await loadAdminData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish product')
    } finally {
      setBusy(false)
    }
  }

  const handleDownloadIdentityDoc = async (submissionId: string) => {
    setError(null)
    try {
      const { blob, filename } = await adminApi.downloadIdentityDocument(submissionId)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to download document')
    }
  }

  const handleReviewIdentity = async (submissionId: string, status: 'approved' | 'rejected') => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await adminApi.reviewIdentitySubmission(submissionId, status, reviewNotes[submissionId])
      setNotice(`Submission ${status}.`)
      await loadAdminData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review submission')
    } finally {
      setBusy(false)
    }
  }

  const handleAgentStatus = async (agentId: string, status: 'active' | 'suspended') => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await adminApi.updateDeliveryAgentStatus(agentId, status)
      setNotice(`Delivery agent ${status}.`)
      await loadAdminData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update agent status')
    } finally {
      setBusy(false)
    }
  }

  const handleAssignAgent = async (shipmentId: string) => {
    const agentId = assignAgentByShipment[shipmentId]
    if (!agentId) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await adminApi.assignShipmentAgent(shipmentId, agentId)
      setNotice('Agent assigned to shipment.')
      await loadAdminData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign agent')
    } finally {
      setBusy(false)
    }
  }

  const handleUpdateShipmentStatus = async (shipmentId: string) => {
    const next = statusByShipment[shipmentId]
    if (!next) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await shipmentsApi.updateStatus(shipmentId, {
        status: next,
        proof_method: next === 'delivered' ? proofMethod : undefined,
        proof_reference: next === 'delivered' ? proofRef : undefined,
      })
      setNotice(`Shipment transitioned to ${next}.`)
      await loadAdminData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update shipment status')
    } finally {
      setBusy(false)
    }
  }

  const onlineAgents = agents.filter((a) => a.status === 'active' && a.availability_status === 'online')

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">PLATFORM ADMIN</p>
          <h1>Operations &amp; Governance</h1>
        </div>
        <button className="outline-button" onClick={loadAdminData} disabled={busy}>
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      <div className="subtabs" role="tablist">
        <button className={tab === 'dashboards' ? 'subtab active' : 'subtab'} onClick={() => setTab('dashboards')}>
          <Activity size={14} /> Dashboards
        </button>
        <button className={tab === 'pricing' ? 'subtab active' : 'subtab'} onClick={() => setTab('pricing')}>
          <Plus size={14} /> Pricing ({rules.length})
        </button>
        <button className={tab === 'products' ? 'subtab active' : 'subtab'} onClick={() => setTab('products')}>
          <PackageCheck size={14} /> Catalog queue ({reviewQueue.length})
        </button>
        <button className={tab === 'identity' ? 'subtab active' : 'subtab'} onClick={() => setTab('identity')}>
          <Users size={14} /> ID review ({submissions.length})
        </button>
        <button className={tab === 'dispatch' ? 'subtab active' : 'subtab'} onClick={() => setTab('dispatch')}>
          <Truck size={14} /> Fleet &amp; dispatch
        </button>
        <button className={tab === 'audit' ? 'subtab active' : 'subtab'} onClick={() => setTab('audit')}>
          <FileText size={14} /> Audit logs
        </button>
      </div>

      {error && <Banner tone="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner tone="success" message={notice} onDismiss={() => setNotice(null)} />}

      {tab === 'dashboards' && (
        <div className="stack-list">
          {summary && (
            <div className="stats-grid">
              <div className="stat-card">
                <span>Users</span>
                <strong>{summary.user_count}</strong>
              </div>
              <div className="stat-card">
                <span>Organizations</span>
                <strong>{summary.organization_count}</strong>
              </div>
              <div className="stat-card">
                <span>Products (Unpublished)</span>
                <strong>
                  {summary.product_count} ({summary.unpublished_product_count})
                </strong>
              </div>
              <div className="stat-card">
                <span>Orders</span>
                <strong>{summary.order_count}</strong>
              </div>
              <div className="stat-card">
                <span>Shipments</span>
                <strong>{summary.shipment_count}</strong>
              </div>
            </div>
          )}

          {opsDash && (
            <div className="split-grid">
              <div className="subpanel">
                <p className="eyebrow">AGENTS BY STATUS</p>
                <KeyValueGrid
                  items={Object.entries(opsDash.agents_by_type_and_status).map(([k, v]) => ({
                    label: k,
                    value: v,
                  }))}
                />
              </div>
              <div className="subpanel">
                <p className="eyebrow">AGENTS BY AVAILABILITY</p>
                <KeyValueGrid
                  items={Object.entries(opsDash.agents_by_type_and_availability).map(([k, v]) => ({
                    label: k,
                    value: v,
                  }))}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'pricing' && (
        <div className="split-grid">
          <form onSubmit={handleCreateRule} className="subpanel stack-form">
            <p className="eyebrow">CREATE PRICING RULE</p>
            <h3>Zone-pair tariff (minor units)</h3>
            <div className="form-grid-2">
              <label>
                Origin zone
                <div className="field">
                  <input required value={originZone} onChange={(e) => setOriginZone(e.target.value)} />
                </div>
              </label>
              <label>
                Destination zone
                <div className="field">
                  <input required value={destZone} onChange={(e) => setDestZone(e.target.value)} />
                </div>
              </label>
              <label>
                Delivery tier
                <div className="field">
                  <input required value={tier} onChange={(e) => setTier(e.target.value)} />
                </div>
              </label>
              <label>
                Currency
                <div className="field">
                  <input required maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value)} />
                </div>
              </label>
              <label>
                Base fare (minor)
                <div className="field">
                  <input
                    type="number"
                    min="0"
                    required
                    value={baseFareMinor}
                    onChange={(e) => setBaseFareMinor(e.target.value)}
                  />
                </div>
              </label>
              <label>
                Per-kg surcharge (minor)
                <div className="field">
                  <input
                    type="number"
                    min="0"
                    required
                    value={perKgMinor}
                    onChange={(e) => setPerKgMinor(e.target.value)}
                  />
                </div>
              </label>
            </div>
            <button type="submit" className="primary-button" disabled={busy}>
              Create rule
            </button>
          </form>

          <div className="subpanel">
            <p className="eyebrow">CONFIGURED RULES</p>
            <div className="stack-list">
              {rules.map((r) => (
                <div key={r.id} className="detail-card">
                  <div className="detail-card-head">
                    <strong>
                      {r.origin_zone} → {r.destination_zone} ({r.delivery_tier})
                    </strong>
                    <StatusPill status={r.enabled ? 'active' : 'offline'} label={r.enabled ? 'Enabled' : 'Disabled'} />
                  </div>
                  <p className="muted-caption">
                    Base: {formatMoney(r.base_fare_minor, r.currency)} + {formatMoney(r.per_kg_minor, r.currency)}/kg
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="stack-list">
          {reviewQueue.length === 0 ? (
            <EmptyState
              icon={<PackageCheck size={24} />}
              title="Review queue is clear"
              description="All merchant products have been published."
            />
          ) : (
            reviewQueue.map((p) => (
              <div key={p.id} className="detail-card">
                <div className="detail-card-head">
                  <div>
                    <strong>{p.title}</strong>
                    <p className="muted-caption">
                      {formatMoney(p.price_minor, p.currency)} · Stock: {p.stock_quantity} · Org {p.organization_id.slice(0, 8)}
                    </p>
                  </div>
                  <button className="primary-button small" onClick={() => void handlePublishProduct(p)} disabled={busy}>
                    <CheckCircle2 size={14} /> Approve &amp; publish
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'identity' && (
        <div className="stack-list">
          {submissions.length === 0 ? (
            <EmptyState
              icon={<Users size={24} />}
              title="No identity submissions"
              description="Customer document uploads appear here for manual review."
            />
          ) : (
            submissions.map((s) => (
              <div key={s.id} className="detail-card">
                <div className="detail-card-head">
                  <div>
                    <strong>{s.document_type}</strong>
                    <p className="muted-caption">
                      User {s.user_id.slice(0, 8)} · Submitted {formatDateTime(s.created_at)}
                    </p>
                  </div>
                  <div className="pill-group">
                    <StatusPill status={s.status} />
                    <button
                      className="outline-button small"
                      onClick={() => void handleDownloadIdentityDoc(s.id)}
                    >
                      <Download size={13} /> Document
                    </button>
                  </div>
                </div>
                {s.status === 'pending' && (
                  <div className="inline-row" style={{ marginTop: 10 }}>
                    <div className="field" style={{ flex: 1 }}>
                      <input
                        value={reviewNotes[s.id] ?? ''}
                        onChange={(e) => setReviewNotes((prev) => ({ ...prev, [s.id]: e.target.value }))}
                        placeholder="Optional review note..."
                      />
                    </div>
                    <button
                      className="primary-button small"
                      onClick={() => void handleReviewIdentity(s.id, 'approved')}
                      disabled={busy}
                    >
                      Approve
                    </button>
                    <button
                      className="outline-button small danger"
                      onClick={() => void handleReviewIdentity(s.id, 'rejected')}
                      disabled={busy}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'dispatch' && (
        <div className="split-grid">
          <div className="subpanel">
            <p className="eyebrow">DELIVERY AGENTS</p>
            <h3>Approve or suspend riders &amp; drivers</h3>
            <div className="stack-list">
              {agents.map((a) => (
                <div key={a.id} className="detail-card">
                  <div className="detail-card-head">
                    <div>
                      <strong>
                        {a.full_name ?? a.email} ({a.agent_type})
                      </strong>
                      <small className="muted-caption" style={{ display: 'block' }}>
                        {a.phone ?? 'No phone'}
                      </small>
                    </div>
                    <div className="pill-group">
                      <StatusPill status={a.status} />
                      <StatusPill status={a.availability_status} />
                    </div>
                  </div>
                  <div className="inline-actions" style={{ marginTop: 10 }}>
                    {a.status !== 'active' && (
                      <button
                        className="primary-button small"
                        onClick={() => void handleAgentStatus(a.id, 'active')}
                        disabled={busy}
                      >
                        Activate
                      </button>
                    )}
                    {a.status !== 'suspended' && (
                      <button
                        className="outline-button small danger"
                        onClick={() => void handleAgentStatus(a.id, 'suspended')}
                        disabled={busy}
                      >
                        Suspend
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="subpanel">
            <p className="eyebrow">SHIPMENT DISPATCH</p>
            <h3>Assign online agents &amp; update status</h3>
            <div className="form-grid-2" style={{ marginBottom: 10 }}>
              <label>
                Proof method (for delivered)
                <div className="field">
                  <select value={proofMethod} onChange={(e) => setProofMethod(e.target.value as ProofMethod)}>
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
                    value={proofRef}
                    onChange={(e) => setProofRef(e.target.value)}
                    placeholder="Reference if marking delivered"
                  />
                </div>
              </label>
            </div>
            <div className="stack-list">
              {shipments.map((s) => (
                <div key={s.id} className="detail-card">
                  <div className="detail-card-head">
                    <strong>{s.tracking_number}</strong>
                    <StatusPill status={s.status} />
                  </div>
                  <div className="inline-row" style={{ marginTop: 8 }}>
                    <select
                      className="compact-select"
                      style={{ flex: 1 }}
                      value={assignAgentByShipment[s.id] ?? ''}
                      onChange={(e) =>
                        setAssignAgentByShipment((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                    >
                      <option value="">Select online agent...</option>
                      {onlineAgents.map((ag) => (
                        <option key={ag.id} value={ag.id}>
                          {ag.full_name ?? ag.email} ({ag.agent_type})
                        </option>
                      ))}
                    </select>
                    <button
                      className="outline-button small"
                      onClick={() => void handleAssignAgent(s.id)}
                      disabled={busy || !assignAgentByShipment[s.id]}
                    >
                      Assign
                    </button>
                  </div>
                  <div className="inline-row" style={{ marginTop: 8 }}>
                    <select
                      className="compact-select"
                      style={{ flex: 1 }}
                      value={statusByShipment[s.id] ?? ''}
                      onChange={(e) =>
                        setStatusByShipment((prev) => ({ ...prev, [s.id]: e.target.value }))
                      }
                    >
                      <option value="">Transition status...</option>
                      {['pickup_scheduled', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'exception', 'cancelled'].map(
                        (st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ),
                      )}
                    </select>
                    <button
                      className="primary-button small"
                      onClick={() => void handleUpdateShipmentStatus(s.id)}
                      disabled={busy || !statusByShipment[s.id]}
                    >
                      Update
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="stack-list">
          {auditLogs.map((log) => (
            <div key={log.id} className="detail-card">
              <div className="detail-card-head">
                <strong>{log.action}</strong>
                <small className="muted-caption">{formatDateTime(log.created_at)}</small>
              </div>
              <p className="muted-caption">
                {log.resource_type} {log.resource_id ? `#${log.resource_id.slice(0, 8)}` : ''} · Details:{' '}
                <code>{JSON.stringify(log.details)}</code>
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
