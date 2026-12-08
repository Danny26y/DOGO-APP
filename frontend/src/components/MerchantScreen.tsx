import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Boxes,
  ClipboardList,
  Edit3,
  Plus,
  RefreshCw,
  Store,
  Truck,
} from 'lucide-react'
import { ApiError } from '../api/client'
import { marketplaceApi, merchantApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type {
  CategoryResponse,
  MerchantDashboardResponse,
  MerchantOrderResponse,
  ProductResponse,
} from '../types/api'
import { formatDateTime, formatMoney } from '../utils/format'
import { Banner, EmptyState, KeyValueGrid, StatusPill } from './ui'

type MerchantTab = 'overview' | 'products' | 'orders'

const NEXT_FULFILLMENT: Record<string, 'accepted' | 'preparing' | 'ready_for_pickup' | 'handed_to_rider' | undefined> = {
  pending: 'accepted',
  accepted: 'preparing',
  preparing: 'ready_for_pickup',
  ready_for_pickup: 'handed_to_rider',
}

export function MerchantScreen({ onRequireAuth }: { onRequireAuth: () => void }) {
  const { user, organizations, activeOrgId, setActiveOrgId } = useAuth()
  const [tab, setTab] = useState<MerchantTab>('overview')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const merchantOrgs = useMemo(
    () => organizations.filter((o) => ['owner', 'admin', 'merchant_staff'].includes(o.role)),
    [organizations],
  )
  const orgId = merchantOrgs.some((o) => o.id === activeOrgId) ? activeOrgId : (merchantOrgs[0]?.id ?? '')

  // Overview & storefront
  const [dashboard, setDashboard] = useState<MerchantDashboardResponse | null>(null)
  const [slug, setSlug] = useState('')
  const [storeDesc, setStoreDesc] = useState('')
  const [supportEmail, setSupportEmail] = useState('')
  const [supportPhone, setSupportPhone] = useState('')
  const [websiteUrl, setWebsiteUrl] = useState('')
  const [logoUrl, setLogoUrl] = useState('')

  // Products & inventory
  const [categories, setCategories] = useState<CategoryResponse[]>([])
  const [products, setProducts] = useState<ProductResponse[]>([])
  const [newTitle, setNewTitle] = useState('')
  const [newCategoryId, setNewCategoryId] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newPriceMajor, setNewPriceMajor] = useState('2500')
  const [newCurrency, setNewCurrency] = useState('NGN')
  const [newInitialStock, setNewInitialStock] = useState('10')

  const [editProduct, setEditProduct] = useState<ProductResponse | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editPriceMajor, setEditPriceMajor] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const [invTargetId, setInvTargetId] = useState<string | null>(null)
  const [invDelta, setInvDelta] = useState('5')
  const [invReason, setInvReason] = useState('Restock batch')

  // Merchant orders
  const [orders, setOrders] = useState<MerchantOrderResponse[]>([])

  const loadMerchantData = useCallback(async () => {
    if (!user || !orgId) return
    setBusy(true)
    setError(null)
    try {
      const [cats, dash, prods, ords] = await Promise.all([
        marketplaceApi.listCategories(),
        merchantApi.dashboard(orgId),
        merchantApi.listProducts(orgId, { limit: 100 }),
        merchantApi.listOrders(orgId),
      ])
      setCategories(cats)
      setNewCategoryId((prev) => prev || cats[0]?.id || '')
      setDashboard(dash)
      setOrders(ords)
      setProducts(prods)

      try {
        const profile = await merchantApi.getStoreProfile(orgId)
        setSlug(profile.storefront_slug)
        setStoreDesc(profile.description)
        setSupportEmail(profile.support_email ?? '')
        setSupportPhone(profile.support_phone ?? '')
        setWebsiteUrl(profile.website_url ?? '')
        setLogoUrl(profile.logo_url ?? '')
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setSlug('')
          setStoreDesc('')
          setSupportEmail('')
          setSupportPhone('')
          setWebsiteUrl('')
          setLogoUrl('')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load merchant workspace')
    } finally {
      setBusy(false)
    }
  }, [user, orgId])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadMerchantData()
    })
    return () => {
      cancelled = true
    }
  }, [loadMerchantData])

  if (!user) {
    return (
      <section className="content-panel panel">
        <div className="page-title-row">
          <div>
            <p className="eyebrow">MERCHANT PORTAL</p>
            <h1>Storefront, Catalog &amp; Fulfillment</h1>
          </div>
        </div>
        <EmptyState
          icon={<Store size={24} />}
          title="Sign in to access your merchant store"
          description="Manage storefront profiles, products, inventory movements, and paid order handoff."
          action={
            <button className="primary-button" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </section>
    )
  }

  if (merchantOrgs.length === 0) {
    return (
      <section className="content-panel panel">
        <div className="page-title-row">
          <div>
            <p className="eyebrow">MERCHANT PORTAL</p>
            <h1>Storefront, Catalog &amp; Fulfillment</h1>
          </div>
        </div>
        <EmptyState
          icon={<Store size={24} />}
          title="No merchant organization membership"
          description="Create an organization in Verification > Organizations & Staff (creator becomes owner) to open a merchant storefront."
        />
      </section>
    )
  }

  const handleSaveStoreProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await merchantApi.upsertStoreProfile(orgId, {
        storefront_slug: slug.trim().toLowerCase(),
        description: storeDesc.trim(),
        support_email: supportEmail.trim() || null,
        support_phone: supportPhone.trim() || null,
        website_url: websiteUrl.trim() || null,
        logo_url: logoUrl.trim() || null,
      })
      setNotice('Storefront profile saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save storefront profile')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const priceMinor = Math.round(Number(newPriceMajor) * 100)
      if (!Number.isFinite(priceMinor) || priceMinor <= 0) {
        setError('Enter a valid positive price.')
        setBusy(false)
        return
      }
      await merchantApi.createProduct({
        organization_id: orgId,
        category_id: newCategoryId,
        title: newTitle.trim(),
        description: newDescription.trim(),
        price_minor: priceMinor,
        currency: newCurrency.trim().toUpperCase(),
        initial_stock: Number(newInitialStock) || 0,
      })
      setNewTitle('')
      setNewDescription('')
      setNotice('Draft product created. A platform admin must publish it before it appears in DOGO Mall.')
      await loadMerchantData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create product')
    } finally {
      setBusy(false)
    }
  }

  const handleUpdateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editProduct) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await merchantApi.updateProduct(editProduct.id, orgId, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        price_minor: Math.round(Number(editPriceMajor) * 100),
      })
      setEditProduct(null)
      setNotice('Product updated.')
      await loadMerchantData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update product')
    } finally {
      setBusy(false)
    }
  }

  const handleAdjustInventory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!invTargetId) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await merchantApi.adjustInventory(invTargetId, orgId, Number(invDelta), invReason.trim())
      setInvTargetId(null)
      setNotice('Inventory adjustment recorded.')
      await loadMerchantData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to adjust inventory')
    } finally {
      setBusy(false)
    }
  }

  const handleAdvanceFulfillment = async (
    orderId: string,
    nextStatus: 'accepted' | 'preparing' | 'ready_for_pickup' | 'handed_to_rider',
  ) => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await merchantApi.transitionFulfillment(orderId, orgId, nextStatus)
      setNotice(`Fulfillment updated to ${nextStatus.replaceAll('_', ' ')}.`)
      await loadMerchantData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to transition fulfillment')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">MERCHANT PORTAL</p>
          <h1>Storefront &amp; Fulfillment</h1>
        </div>
        <div className="inline-actions">
          <select
            className="compact-select"
            value={orgId}
            onChange={(e) => setActiveOrgId(e.target.value)}
            aria-label="Merchant organization"
          >
            {merchantOrgs.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.role})
              </option>
            ))}
          </select>
          <button className="outline-button" onClick={loadMerchantData} disabled={busy}>
            <RefreshCw size={14} />
          </button>
        </div>
      </div>

      <div className="subtabs" role="tablist">
        <button className={tab === 'overview' ? 'subtab active' : 'subtab'} onClick={() => setTab('overview')}>
          <Store size={14} /> Dashboard &amp; Storefront
        </button>
        <button className={tab === 'products' ? 'subtab active' : 'subtab'} onClick={() => setTab('products')}>
          <Boxes size={14} /> Products ({products.length})
        </button>
        <button className={tab === 'orders' ? 'subtab active' : 'subtab'} onClick={() => setTab('orders')}>
          <ClipboardList size={14} /> Fulfillment ({orders.length})
        </button>
      </div>

      {error && <Banner tone="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner tone="success" message={notice} onDismiss={() => setNotice(null)} />}

      {tab === 'overview' && (
        <>
          {dashboard && (
            <div className="stats-grid" style={{ marginBottom: 18 }}>
              <div className="stat-card">
                <span>Products</span>
                <strong>{dashboard.product_count}</strong>
              </div>
              <div className="stat-card">
                <span>Published</span>
                <strong>{dashboard.published_product_count}</strong>
              </div>
              <div className="stat-card">
                <span>Out of stock</span>
                <strong>{dashboard.out_of_stock_product_count}</strong>
              </div>
              <div className="stat-card">
                <span>Orders</span>
                <strong>{dashboard.order_count}</strong>
              </div>
            </div>
          )}

          <form onSubmit={handleSaveStoreProfile} className="subpanel stack-form">
            <p className="eyebrow">PUBLIC STOREFRONT PROFILE</p>
            <h3>Configure storefront metadata</h3>
            <div className="form-grid-2">
              <label>
                Storefront slug (lowercase letters, numbers, hyphens)
                <div className="field">
                  <input
                    required
                    pattern="^[a-z0-9]+(?:-[a-z0-9]+)*$"
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="lagos-fresh-mart"
                  />
                </div>
              </label>
              <label>
                Support email
                <div className="field">
                  <input
                    type="email"
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    placeholder="support@store.example"
                  />
                </div>
              </label>
            </div>
            <label>
              Store description
              <textarea
                className="textarea-field"
                rows={3}
                value={storeDesc}
                onChange={(e) => setStoreDesc(e.target.value)}
                placeholder="Describe what your store offers..."
              />
            </label>
            <div className="form-grid-2">
              <label>
                Support phone
                <div className="field">
                  <input
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    placeholder="+2348000000000"
                  />
                </div>
              </label>
              <label>
                Website URL
                <div className="field">
                  <input
                    type="url"
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://example.com"
                  />
                </div>
              </label>
            </div>
            <label>
              Logo URL (externally hosted public asset)
              <div className="field">
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://example.com/logo.png"
                />
              </div>
            </label>
            <button type="submit" className="primary-button" disabled={busy}>
              Save storefront profile
            </button>
          </form>
        </>
      )}

      {tab === 'products' && (
        <div className="split-grid">
          <form onSubmit={handleCreateProduct} className="subpanel stack-form">
            <p className="eyebrow">NEW CATALOG ITEM</p>
            <h3>Create draft product</h3>
            <label>
              Product title
              <div className="field">
                <input required minLength={2} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
              </div>
            </label>
            <label>
              Department category
              <div className="field">
                <select value={newCategoryId} onChange={(e) => setNewCategoryId(e.target.value)} required>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </label>
            <div className="form-grid-2">
              <label>
                Price (major units, e.g. 2500.00)
                <div className="field">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={newPriceMajor}
                    onChange={(e) => setNewPriceMajor(e.target.value)}
                  />
                </div>
              </label>
              <label>
                Currency
                <div className="field">
                  <input
                    required
                    maxLength={3}
                    value={newCurrency}
                    onChange={(e) => setNewCurrency(e.target.value.toUpperCase())}
                  />
                </div>
              </label>
            </div>
            <label>
              Initial stock quantity
              <div className="field">
                <input
                  type="number"
                  min="0"
                  required
                  value={newInitialStock}
                  onChange={(e) => setNewInitialStock(e.target.value)}
                />
              </div>
            </label>
            <label>
              Description
              <textarea
                className="textarea-field"
                rows={3}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </label>
            <button type="submit" className="primary-button" disabled={busy || !newCategoryId}>
              <Plus size={15} /> Create draft product
            </button>
          </form>

          <div className="subpanel">
            <p className="eyebrow">MERCHANT CATALOG</p>
            <h3>Products &amp; inventory</h3>

            {editProduct && (
              <form onSubmit={handleUpdateProduct} className="detail-card stack-form" style={{ marginBottom: 14 }}>
                <p className="eyebrow">EDIT PRODUCT</p>
                <div className="field">
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required />
                </div>
                <div className="field">
                  <input
                    type="number"
                    step="0.01"
                    value={editPriceMajor}
                    onChange={(e) => setEditPriceMajor(e.target.value)}
                    required
                  />
                </div>
                <textarea
                  className="textarea-field"
                  rows={2}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                />
                <div className="inline-actions">
                  <button type="submit" className="primary-button small" disabled={busy}>
                    Save changes
                  </button>
                  <button type="button" className="outline-button small" onClick={() => setEditProduct(null)}>
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {products.length === 0 ? (
              <p className="muted-caption">No products yet for this organization.</p>
            ) : (
              <div className="stack-list">
                {products.map((p) => (
                  <div key={p.id} className="detail-card">
                    <div className="detail-card-head">
                      <div>
                        <strong>{p.title}</strong>
                        <small className="muted-caption" style={{ display: 'block' }}>
                          {formatMoney(p.price_minor, p.currency)} · Stock: {p.stock_quantity}
                        </small>
                      </div>
                      <StatusPill
                        status={p.published ? 'active' : 'pending'}
                        label={p.published ? 'Published' : 'Pending review'}
                      />
                    </div>
                    <div className="inline-actions" style={{ marginTop: 10 }}>
                      <button
                        type="button"
                        className="outline-button small"
                        onClick={() => {
                          setEditProduct(p)
                          setEditTitle(p.title)
                          setEditPriceMajor((p.price_minor / 100).toFixed(2))
                          setEditDescription(p.description)
                        }}
                      >
                        <Edit3 size={13} /> Edit
                      </button>
                      <button
                        type="button"
                        className="outline-button small"
                        onClick={() => {
                          setInvTargetId(invTargetId === p.id ? null : p.id)
                          setInvDelta('5')
                          setInvReason('Restock batch')
                        }}
                      >
                        Adjust stock
                      </button>
                    </div>
                    {invTargetId === p.id && (
                      <form onSubmit={handleAdjustInventory} className="inline-row" style={{ marginTop: 10 }}>
                        <div className="field" style={{ width: 90 }}>
                          <input
                            type="number"
                            required
                            value={invDelta}
                            onChange={(e) => setInvDelta(e.target.value)}
                            placeholder="+5 / -2"
                          />
                        </div>
                        <div className="field" style={{ flex: 1 }}>
                          <input
                            required
                            minLength={3}
                            value={invReason}
                            onChange={(e) => setInvReason(e.target.value)}
                            placeholder="Reason"
                          />
                        </div>
                        <button type="submit" className="primary-button small" disabled={busy}>
                          Apply
                        </button>
                      </form>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'orders' && (
        <div>
          {orders.length === 0 ? (
            <EmptyState
              icon={<Truck size={24} />}
              title="No merchant orders yet"
              description="Paid customer orders containing items from this store appear here for step-by-step fulfillment."
            />
          ) : (
            <div className="stack-list">
              {orders.map((order) => {
                const currentFulfillment = order.fulfillment_status ?? 'pending'
                const nextStep = NEXT_FULFILLMENT[currentFulfillment]
                const canFulfill =
                  order.payment_status === 'paid' && order.status !== 'paid_needs_review' && Boolean(nextStep)
                return (
                  <article key={order.id} className="detail-card">
                    <div className="detail-card-head">
                      <div>
                        <p className="eyebrow">ORDER #{order.id.slice(0, 8)}</p>
                        <h3>{formatMoney(order.merchant_subtotal_minor, order.currency)}</h3>
                        <small className="muted-caption">{formatDateTime(order.created_at)}</small>
                      </div>
                      <div className="pill-group">
                        <StatusPill status={order.status} />
                        <StatusPill status={order.payment_status} label={`Pay: ${order.payment_status}`} />
                        {order.fulfillment_status && (
                          <StatusPill
                            status={order.fulfillment_status}
                            label={`Fulfillment: ${order.fulfillment_status.replaceAll('_', ' ')}`}
                          />
                        )}
                      </div>
                    </div>

                    <KeyValueGrid
                      items={order.items.map((item) => ({
                        label: `${item.product_title} × ${item.quantity}`,
                        value: formatMoney(item.line_total_minor, item.currency),
                      }))}
                    />

                    {canFulfill && nextStep && (
                      <div className="inline-actions" style={{ marginTop: 12 }}>
                        <button
                          className="primary-button small"
                          onClick={() => void handleAdvanceFulfillment(order.id, nextStep)}
                          disabled={busy}
                        >
                          Advance to {nextStep.replaceAll('_', ' ')}
                        </button>
                      </div>
                    )}
                    {order.status === 'paid_needs_review' && (
                      <Banner
                        tone="error"
                        message="Order requires platform inventory review before automatic fulfillment."
                      />
                    )}
                  </article>
                )
              })}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
