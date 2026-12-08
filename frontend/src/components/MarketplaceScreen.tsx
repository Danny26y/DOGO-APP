import { useCallback, useEffect, useState } from 'react'
import {
  CreditCard,
  ExternalLink,
  MapPin,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Store,
  Trash2,
  XCircle,
} from 'lucide-react'
import { customersApi, marketplaceApi, ordersApi, paymentsApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type {
  CartResponse,
  CategoryResponse,
  CustomerAddressResponse,
  CustomerDashboardResponse,
  OrderResponse,
  ProductResponse,
  PublicStorefrontResponse,
} from '../types/api'
import { createIdempotencyKey, formatDateTime, formatMoney } from '../utils/format'
import { Banner, EmptyState, KeyValueGrid, StatusPill } from './ui'

type MallTab = 'browse' | 'storefront' | 'cart' | 'orders'

export function MarketplaceScreen({ onRequireAuth }: { onRequireAuth: () => void }) {
  const { user } = useAuth()
  const [tab, setTab] = useState<MallTab>('browse')

  // Catalog
  const [categories, setCategories] = useState<CategoryResponse[]>([])
  const [products, setProducts] = useState<ProductResponse[]>([])
  const [search, setSearch] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [catalogBusy, setCatalogBusy] = useState(false)
  const [catalogError, setCatalogError] = useState<string | null>(null)

  // Public storefront
  const [storeSlug, setStoreSlug] = useState('')
  const [storefront, setStorefront] = useState<PublicStorefrontResponse | null>(null)
  const [storeError, setStoreError] = useState<string | null>(null)
  const [storeBusy, setStoreBusy] = useState(false)

  // Cart & checkout
  const [cart, setCart] = useState<CartResponse>({ items: [] })
  const [addresses, setAddresses] = useState<CustomerAddressResponse[]>([])
  const [selectedAddressId, setSelectedAddressId] = useState('')
  const [checkoutIdempotencyKey, setCheckoutIdempotencyKey] = useState(createIdempotencyKey)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionNotice, setActionNotice] = useState<string | null>(null)

  // Orders & Customer dashboard
  const [dashboard, setDashboard] = useState<CustomerDashboardResponse | null>(null)
  const [orders, setOrders] = useState<OrderResponse[]>([])
  const [cancelOrderId, setCancelOrderId] = useState<string | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [checkoutRedirectUrl, setCheckoutRedirectUrl] = useState<string | null>(null)

  const loadCatalog = useCallback(async () => {
    setCatalogBusy(true)
    setCatalogError(null)
    try {
      const [cats, items] = await Promise.all([
        marketplaceApi.listCategories(),
        marketplaceApi.listProducts({ search: search.trim() || undefined, category_id: categoryId || undefined, limit: 24 }),
      ])
      setCategories(cats)
      setProducts(items)
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load catalog')
    } finally {
      setCatalogBusy(false)
    }
  }, [search, categoryId])

  const loadCustomerData = useCallback(async () => {
    if (!user) {
      setCart({ items: [] })
      setAddresses([])
      setOrders([])
      setDashboard(null)
      return
    }
    try {
      const [c, addrs, ords, dash] = await Promise.all([
        ordersApi.getCart(),
        customersApi.listAddresses(),
        ordersApi.listOrders(),
        customersApi.dashboard(),
      ])
      setCart(c)
      setAddresses(addrs)
      setOrders(ords)
      setDashboard(dash)
      setSelectedAddressId((prev) => {
        if (prev && addrs.some((a) => a.id === prev)) return prev
        return addrs.find((a) => a.is_default)?.id ?? addrs[0]?.id ?? ''
      })
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to load customer cart or orders')
    }
  }, [user])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadCatalog()
    })
    return () => {
      cancelled = true
    }
  }, [loadCatalog])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadCustomerData()
    })
    return () => {
      cancelled = true
    }
  }, [loadCustomerData])

  const handleLoadStorefront = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!storeSlug.trim()) return
    setStoreBusy(true)
    setStoreError(null)
    setStorefront(null)
    try {
      setStorefront(await marketplaceApi.getStorefront(storeSlug))
    } catch (err) {
      setStoreError(err instanceof Error ? err.message : 'Storefront not found')
    } finally {
      setStoreBusy(false)
    }
  }

  const handleAddToCart = async (product: ProductResponse) => {
    if (!user) {
      onRequireAuth()
      return
    }
    setActionError(null)
    setActionNotice(null)
    setActionBusy(true)
    try {
      const currentQty = cart.items.find((i) => i.product_id === product.id)?.quantity ?? 0
      const updated = await ordersApi.setCartItem(product.id, currentQty + 1)
      setCart(updated)
      setCheckoutIdempotencyKey(createIdempotencyKey())
      setActionNotice(`Added "${product.title}" to cart.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update cart')
    } finally {
      setActionBusy(false)
    }
  }

  const handleSetQty = async (productId: string, qty: number) => {
    setActionError(null)
    setActionBusy(true)
    try {
      const updated =
        qty <= 0 ? await ordersApi.removeCartItem(productId) : await ordersApi.setCartItem(productId, qty)
      setCart(updated)
      setCheckoutIdempotencyKey(createIdempotencyKey())
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update cart item')
    } finally {
      setActionBusy(false)
    }
  }

  const handleCreateOrder = async () => {
    if (!selectedAddressId) {
      setActionError('Select or add a saved delivery address in Verification > Saved Addresses before placing an order.')
      return
    }
    setActionError(null)
    setActionNotice(null)
    setActionBusy(true)
    try {
      const order = await ordersApi.createOrder(selectedAddressId, checkoutIdempotencyKey)
      setCheckoutIdempotencyKey(createIdempotencyKey())
      setActionNotice(`Order #${order.id.slice(0, 8)} created in awaiting_payment status. Initialize Paystack payment to pay.`)
      await loadCustomerData()
      setTab('orders')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not create order')
    } finally {
      setActionBusy(false)
    }
  }

  const handleInitializePaystack = async (orderId: string) => {
    setActionError(null)
    setActionNotice(null)
    setCheckoutRedirectUrl(null)
    setActionBusy(true)
    try {
      const returnUrl = `${window.location.origin}/?payment_return=1&order_id=${encodeURIComponent(orderId)}`
      const intent = await paymentsApi.initialize(orderId, returnUrl)
      setCheckoutRedirectUrl(intent.checkout_url)
      setActionNotice(
        `Paystack session ${intent.reference} initialized. Open the checkout link below to pay. Confirmation occurs only via verified webhook.`,
      )
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not initialize Paystack checkout')
    } finally {
      setActionBusy(false)
    }
  }

  const handleCancelOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cancelOrderId || !cancelReason.trim()) return
    setActionBusy(true)
    setActionError(null)
    try {
      await ordersApi.cancelOrder(cancelOrderId, cancelReason.trim())
      setCancelOrderId(null)
      setCancelReason('')
      setActionNotice('Unpaid order cancelled.')
      await loadCustomerData()
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not cancel order')
    } finally {
      setActionBusy(false)
    }
  }

  const cartSubtotalMinor = cart.items.reduce((sum, item) => sum + item.quantity * item.unit_price_minor, 0)
  const cartCurrency = cart.items[0]?.currency ?? 'NGN'
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? 'Catalog'

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">DOGO MALL</p>
          <h1>Marketplace &amp; Orders</h1>
        </div>
        <button className="outline-button" onClick={() => setTab('cart')}>
          <ShoppingCart size={15} /> Cart ({cart.items.reduce((n, i) => n + i.quantity, 0)})
        </button>
      </div>

      <div className="subtabs" role="tablist">
        <button className={tab === 'browse' ? 'subtab active' : 'subtab'} onClick={() => setTab('browse')}>
          <ShoppingBag size={14} /> Browse products
        </button>
        <button className={tab === 'storefront' ? 'subtab active' : 'subtab'} onClick={() => setTab('storefront')}>
          <Store size={14} /> Storefront lookup
        </button>
        <button className={tab === 'cart' ? 'subtab active' : 'subtab'} onClick={() => setTab('cart')}>
          <ShoppingCart size={14} /> Cart &amp; checkout
        </button>
        <button className={tab === 'orders' ? 'subtab active' : 'subtab'} onClick={() => setTab('orders')}>
          <Package size={14} /> My orders ({orders.length})
        </button>
      </div>

      {actionError && <Banner tone="error" message={actionError} onDismiss={() => setActionError(null)} />}
      {actionNotice && <Banner tone="success" message={actionNotice} onDismiss={() => setActionNotice(null)} />}

      {checkoutRedirectUrl && (
        <div className="callout-box" style={{ marginBottom: 14 }}>
          <div>
            <strong>Paystack Hosted Checkout Ready</strong>
            <p className="muted-caption">
              Complete payment on Paystack. Redirects do not verify payment; refresh orders after webhook delivery.
            </p>
          </div>
          <a href={checkoutRedirectUrl} target="_blank" rel="noreferrer" className="primary-button">
            Open Paystack <ExternalLink size={14} />
          </a>
        </div>
      )}

      {tab === 'browse' && (
        <>
          <div className="filter-bar">
            <div className="field" style={{ flex: 1 }}>
              <Search size={16} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search published products..."
              />
            </div>
            <select
              className="compact-select"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="">All departments</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button className="outline-button" onClick={loadCatalog} disabled={catalogBusy}>
              <RefreshCw size={14} />
            </button>
          </div>

          {catalogError && <Banner tone="error" message={catalogError} />}

          {products.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag size={24} />}
              title="No published in-stock products match"
              description="Merchants create draft products and platform administrators publish them after review."
            />
          ) : (
            <div className="card-grid">
              {products.map((p) => (
                <article key={p.id} className="product-card">
                  <div className="product-card-top">
                    <span className="eyebrow">{categoryName(p.category_id)}</span>
                    <StatusPill status="active" label={`${p.stock_quantity} in stock`} />
                  </div>
                  <h3>{p.title}</h3>
                  <p className="product-desc">{p.description || 'No description provided.'}</p>
                  <div className="product-card-foot">
                    <strong>{formatMoney(p.price_minor, p.currency)}</strong>
                    <button
                      className="primary-button small"
                      onClick={() => void handleAddToCart(p)}
                      disabled={actionBusy}
                    >
                      Add to cart
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'storefront' && (
        <div className="subpanel">
          <form onSubmit={handleLoadStorefront} className="inline-row">
            <div className="field" style={{ flex: 1 }}>
              <Store size={16} />
              <input
                required
                value={storeSlug}
                onChange={(e) => setStoreSlug(e.target.value)}
                placeholder="Enter storefront slug (e.g. lagos-fresh-mart)"
              />
            </div>
            <button type="submit" className="primary-button" disabled={storeBusy}>
              {storeBusy ? 'Loading...' : 'Visit storefront'}
            </button>
          </form>
          {storeError && (
            <div style={{ marginTop: 12 }}>
              <Banner tone="error" message={storeError} />
            </div>
          )}
          {storefront && (
            <div style={{ marginTop: 18 }}>
              <div className="detail-card">
                <div className="detail-card-head">
                  <div>
                    <p className="eyebrow">PUBLIC STOREFRONT · /{storefront.storefront_slug}</p>
                    <h3>{storefront.organization_name}</h3>
                    <p className="muted-caption">{storefront.description}</p>
                  </div>
                  {storefront.logo_url && (
                    <img src={storefront.logo_url} alt={storefront.organization_name} className="store-logo" />
                  )}
                </div>
                <KeyValueGrid
                  items={[
                    { label: 'Support email', value: storefront.support_email ?? '—' },
                    { label: 'Support phone', value: storefront.support_phone ?? '—' },
                    {
                      label: 'Website',
                      value: storefront.website_url ? (
                        <a href={storefront.website_url} target="_blank" rel="noreferrer" className="inline-link">
                          {storefront.website_url}
                        </a>
                      ) : (
                        '—'
                      ),
                    },
                  ]}
                />
              </div>
              <div className="card-grid" style={{ marginTop: 14 }}>
                {storefront.products.map((p) => (
                  <article key={p.id} className="product-card">
                    <h3>{p.title}</h3>
                    <p className="product-desc">{p.description}</p>
                    <div className="product-card-foot">
                      <strong>{formatMoney(p.price_minor, p.currency)}</strong>
                      <button className="primary-button small" onClick={() => void handleAddToCart(p)}>
                        Add to cart
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'cart' && (
        <div>
          {!user ? (
            <EmptyState
              icon={<ShoppingCart size={24} />}
              title="Sign in to manage your cart and checkout"
              description="Cart items are saved to your account and checked out against a saved delivery address."
              action={
                <button className="primary-button" onClick={onRequireAuth}>
                  Sign in
                </button>
              }
            />
          ) : cart.items.length === 0 ? (
            <EmptyState
              icon={<ShoppingCart size={24} />}
              title="Your cart is empty"
              description="Add published items from DOGO Mall to build an order."
              action={
                <button className="primary-button" onClick={() => setTab('browse')}>
                  Browse products
                </button>
              }
            />
          ) : (
            <div className="split-grid">
              <div className="subpanel">
                <p className="eyebrow">ITEMS</p>
                <h3>Your shopping cart</h3>
                <div className="simple-list">
                  {cart.items.map((item) => (
                    <div key={item.product_id} className="cart-row">
                      <div>
                        <strong>{item.product_title}</strong>
                        <small className="muted-caption">
                          {formatMoney(item.unit_price_minor, item.currency)} each · {item.available_stock} available
                        </small>
                      </div>
                      <div className="qty-controls">
                        <button
                          type="button"
                          className="outline-button small"
                          onClick={() => void handleSetQty(item.product_id, item.quantity - 1)}
                          disabled={actionBusy}
                        >
                          −
                        </button>
                        <span>{item.quantity}</span>
                        <button
                          type="button"
                          className="outline-button small"
                          onClick={() => void handleSetQty(item.product_id, item.quantity + 1)}
                          disabled={actionBusy || item.quantity >= item.available_stock}
                        >
                          +
                        </button>
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => void handleSetQty(item.product_id, 0)}
                          aria-label="Remove item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="subpanel">
                <p className="eyebrow">CHECKOUT</p>
                <h3>Delivery address &amp; order</h3>
                {addresses.length === 0 ? (
                  <Banner
                    tone="info"
                    message="You have no saved delivery addresses. Add one in Verification > Saved Addresses first."
                  />
                ) : (
                  <label>
                    Select delivery address
                    <div className="field">
                      <MapPin size={16} />
                      <select
                        value={selectedAddressId}
                        onChange={(e) => setSelectedAddressId(e.target.value)}
                      >
                        {addresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.label} — {a.address_line1}, {a.city} ({a.state})
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>
                )}

                <div className="detail-card" style={{ marginTop: 14 }}>
                  <KeyValueGrid
                    items={[
                      { label: 'Items subtotal', value: formatMoney(cartSubtotalMinor, cartCurrency) },
                      { label: 'Order state after submit', value: 'awaiting_payment (unpaid)' },
                    ]}
                  />
                </div>

                <button
                  type="button"
                  className="primary-button modal-submit"
                  onClick={handleCreateOrder}
                  disabled={actionBusy || !selectedAddressId}
                >
                  {actionBusy ? 'Creating order...' : 'Place order (awaiting payment)'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'orders' && (
        <div>
          {!user ? (
            <EmptyState
              icon={<Package size={24} />}
              title="Sign in to view your orders"
              description="Track awaiting_payment, paid, and fulfilled orders for your customer account."
              action={
                <button className="primary-button" onClick={onRequireAuth}>
                  Sign in
                </button>
              }
            />
          ) : (
            <>
              {dashboard && (
                <div className="stats-grid" style={{ marginBottom: 16 }}>
                  <div className="stat-card">
                    <span>Total orders</span>
                    <strong>{dashboard.order_count}</strong>
                  </div>
                  <div className="stat-card">
                    <span>Saved addresses</span>
                    <strong>{dashboard.saved_address_count}</strong>
                  </div>
                  {Object.entries(dashboard.orders_by_status).map(([st, count]) => (
                    <div className="stat-card" key={st}>
                      <span>{st.replaceAll('_', ' ')}</span>
                      <strong>{count}</strong>
                    </div>
                  ))}
                </div>
              )}

              <div className="toolbar-row">
                <span className="muted-caption">{orders.length} order(s)</span>
                <button className="outline-button small" onClick={loadCustomerData}>
                  <RefreshCw size={13} /> Refresh status
                </button>
              </div>

              {orders.length === 0 ? (
                <EmptyState
                  icon={<Package size={24} />}
                  title="No orders yet"
                  description="Place an order from your cart to see it here."
                />
              ) : (
                <div className="stack-list">
                  {orders.map((order) => (
                    <article key={order.id} className="detail-card">
                      <div className="detail-card-head">
                        <div>
                          <p className="eyebrow">ORDER #{order.id.slice(0, 8)}</p>
                          <h3>{formatMoney(order.subtotal_minor, order.currency)}</h3>
                          <small className="muted-caption">Created {formatDateTime(order.created_at)}</small>
                        </div>
                        <div className="pill-group">
                          <StatusPill status={order.status} />
                          <StatusPill status={order.payment_status} label={`Payment: ${order.payment_status}`} />
                        </div>
                      </div>

                      {order.delivery_address_snapshot && (
                        <p className="muted-caption" style={{ marginTop: 8 }}>
                          Ship to: {order.delivery_address_snapshot.recipient_name} ·{' '}
                          {order.delivery_address_snapshot.address_line1}, {order.delivery_address_snapshot.city},{' '}
                          {order.delivery_address_snapshot.state}
                        </p>
                      )}

                      <div className="simple-list" style={{ marginTop: 10 }}>
                        {order.items.map((item) => (
                          <div key={`${order.id}-${item.product_id}`} className="simple-row">
                            <span>
                              {item.product_title} × {item.quantity}
                            </span>
                            <strong>{formatMoney(item.line_total_minor, item.currency)}</strong>
                          </div>
                        ))}
                      </div>

                      {order.cancellation_reason && (
                        <p className="muted-caption" style={{ marginTop: 8 }}>
                          Cancelled: {order.cancellation_reason} ({formatDateTime(order.cancelled_at)})
                        </p>
                      )}

                      {order.status === 'awaiting_payment' && order.payment_status === 'pending' && (
                        <div className="inline-actions" style={{ marginTop: 12 }}>
                          <button
                            className="primary-button small"
                            onClick={() => void handleInitializePaystack(order.id)}
                            disabled={actionBusy}
                          >
                            <CreditCard size={14} /> Pay with Paystack
                          </button>
                          <button
                            className="outline-button small danger"
                            onClick={() => {
                              setCancelOrderId(order.id)
                              setCancelReason('')
                            }}
                          >
                            <XCircle size={14} /> Cancel unpaid order
                          </button>
                        </div>
                      )}

                      {cancelOrderId === order.id && (
                        <form onSubmit={handleCancelOrder} className="inline-row" style={{ marginTop: 10 }}>
                          <div className="field" style={{ flex: 1 }}>
                            <input
                              required
                              value={cancelReason}
                              onChange={(e) => setCancelReason(e.target.value)}
                              placeholder="Required cancellation reason..."
                            />
                          </div>
                          <button type="submit" className="primary-button small" disabled={actionBusy}>
                            Confirm cancel
                          </button>
                          <button
                            type="button"
                            className="outline-button small"
                            onClick={() => setCancelOrderId(null)}
                          >
                            Keep
                          </button>
                        </form>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  )
}
