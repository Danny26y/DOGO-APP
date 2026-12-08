import { useState } from 'react'
import { ArrowLeft, Box, CheckCircle2, MapPin, PackageCheck, Scale, X } from 'lucide-react'
import { organizationsApi, pricingApi, shipmentsApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type { QuoteResponse, ShipmentResponse } from '../types/api'
import { formatDateTime, formatMoney } from '../utils/format'
import { Banner, StatusPill } from './ui'

export function BookingModal({
  onClose,
  onCreated,
  onRequireAuth,
}: {
  onClose: () => void
  onCreated?: (shipment: ShipmentResponse) => void
  onRequireAuth: () => void
}) {
  const { user, organizations, activeOrgId, setActiveOrgId, refreshAccount } = useAuth()
  const [step, setStep] = useState<'quote' | 'book' | 'confirmed'>('quote')

  const [originZone, setOriginZone] = useState('ibadan')
  const [destinationZone, setDestinationZone] = useState('lagos')
  const [deliveryTier, setDeliveryTier] = useState('standard')
  const [weightKg, setWeightKg] = useState('2.25')

  const [quote, setQuote] = useState<QuoteResponse | null>(null)
  const [orgId, setOrgId] = useState(activeOrgId || organizations[0]?.id || '')
  const [newOrgName, setNewOrgName] = useState('')
  const [pickupAddress, setPickupAddress] = useState('')
  const [destinationAddress, setDestinationAddress] = useState('')
  const [recipientName, setRecipientName] = useState('')
  const [recipientPhone, setRecipientPhone] = useState('')
  const [packageCategory, setPackageCategory] = useState<'documents' | 'food' | 'parcel' | 'electronics'>('parcel')

  const [createdShipment, setCreatedShipment] = useState<ShipmentResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleGetQuote = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const numericWeight = Number(weightKg)
    if (!Number.isFinite(numericWeight) || numericWeight <= 0) {
      setError('Enter a valid parcel weight greater than 0 kg.')
      return
    }
    setBusy(true)
    try {
      const res = await pricingApi.createQuote({
        origin_zone: originZone.trim().toLowerCase(),
        destination_zone: destinationZone.trim().toLowerCase(),
        delivery_tier: deliveryTier.trim().toLowerCase(),
        package_weight_kg: numericWeight,
      })
      setQuote(res)
      setStep('book')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch quote')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateQuickOrg = async () => {
    if (!newOrgName.trim()) return
    setBusy(true)
    setError(null)
    try {
      const created = await organizationsApi.create(newOrgName.trim(), 'business')
      await refreshAccount()
      setOrgId(created.id)
      setActiveOrgId(created.id)
      setNewOrgName('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create organization')
    } finally {
      setBusy(false)
    }
  }

  const handleBookShipment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quote) return
    const selectedOrg = orgId || activeOrgId || organizations[0]?.id
    if (!selectedOrg) {
      setError('Select or create an organization first to book a shipment.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const shipment = await shipmentsApi.create({
        organization_id: selectedOrg,
        quote_id: quote.quote_id,
        origin_zone: quote.origin_zone,
        destination_zone: quote.destination_zone,
        delivery_tier: quote.delivery_tier,
        package_weight_kg: Number(quote.package_weight_kg),
        pickup_address: pickupAddress.trim(),
        destination_address: destinationAddress.trim(),
        recipient_name: recipientName.trim(),
        recipient_phone: recipientPhone.trim(),
        package_category: packageCategory,
      })
      setCreatedShipment(shipment)
      setStep('confirmed')
      onCreated?.(shipment)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to book shipment')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Quote and book shipment">
      <div className="modal booking-modal wide">
        <button className="modal-close" onClick={onClose} aria-label="Close booking modal">
          <X size={18} />
        </button>

        {error && <Banner tone="error" message={error} />}

        {step === 'quote' && (
          <form onSubmit={handleGetQuote}>
            <p className="eyebrow">RATE QUOTE</p>
            <h2>Calculate delivery fare</h2>
            <div className="form-grid-2">
              <label>
                Origin zone
                <div className="field">
                  <MapPin size={16} />
                  <input
                    required
                    value={originZone}
                    onChange={(e) => setOriginZone(e.target.value)}
                    placeholder="e.g. ibadan"
                  />
                </div>
              </label>
              <label>
                Destination zone
                <div className="field">
                  <MapPin size={16} />
                  <input
                    required
                    value={destinationZone}
                    onChange={(e) => setDestinationZone(e.target.value)}
                    placeholder="e.g. lagos"
                  />
                </div>
              </label>
            </div>

            <div className="form-grid-2">
              <label>
                Delivery tier
                <div className="field">
                  <PackageCheck size={16} />
                  <select value={deliveryTier} onChange={(e) => setDeliveryTier(e.target.value)}>
                    <option value="standard">standard</option>
                    <option value="express">express</option>
                    <option value="scheduled">scheduled</option>
                    <option value="same_day">same_day</option>
                  </select>
                </div>
              </label>
              <label>
                Weight (kg)
                <div className="field">
                  <Scale size={16} />
                  <input
                    type="number"
                    step="0.001"
                    min="0.001"
                    max="250"
                    required
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                  />
                </div>
              </label>
            </div>

            <button type="submit" className="primary-button modal-submit" disabled={busy}>
              {busy ? 'Calculating...' : 'Get approved quote'}
            </button>
          </form>
        )}

        {step === 'book' && quote && (
          <form onSubmit={handleBookShipment}>
            <button type="button" className="text-back" onClick={() => setStep('quote')}>
              <ArrowLeft size={14} /> Edit route &amp; weight
            </button>
            <p className="eyebrow">QUOTE READY</p>
            <h2>{formatMoney(quote.amount_minor, quote.currency)}</h2>
            <p className="muted-caption">
              {quote.origin_zone} → {quote.destination_zone} · {quote.delivery_tier} · {quote.package_weight_kg} kg ·
              Expires {formatDateTime(quote.expires_at)}
            </p>

            {!user ? (
              <div className="callout-box" style={{ marginTop: 16 }}>
                <p>Sign in with an organization account to convert this quote into a shipment booking.</p>
                <button type="button" className="primary-button" onClick={onRequireAuth}>
                  Sign in to book
                </button>
              </div>
            ) : (
              <>
                {organizations.length > 0 ? (
                  <label>
                    Billing / dispatching organization
                    <div className="field">
                      <Box size={16} />
                      <select
                        value={orgId || activeOrgId || organizations[0]?.id}
                        onChange={(e) => setOrgId(e.target.value)}
                      >
                        {organizations.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.role})
                          </option>
                        ))}
                      </select>
                    </div>
                  </label>
                ) : (
                  <div className="callout-box" style={{ marginTop: 12 }}>
                    <p>You need an organization membership to book shipments.</p>
                    <div className="inline-row">
                      <div className="field" style={{ flex: 1 }}>
                        <input
                          value={newOrgName}
                          onChange={(e) => setNewOrgName(e.target.value)}
                          placeholder="New organization name"
                        />
                      </div>
                      <button
                        type="button"
                        className="outline-button"
                        onClick={handleCreateQuickOrg}
                        disabled={busy || !newOrgName.trim()}
                      >
                        Create
                      </button>
                    </div>
                  </div>
                )}

                <label>
                  Pickup street address
                  <div className="field">
                    <MapPin size={16} />
                    <input
                      required
                      minLength={5}
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                      placeholder="14 Admiralty Way, Lekki Phase 1"
                    />
                  </div>
                </label>

                <label>
                  Destination street address
                  <div className="field">
                    <MapPin size={16} />
                    <input
                      required
                      minLength={5}
                      value={destinationAddress}
                      onChange={(e) => setDestinationAddress(e.target.value)}
                      placeholder="22 Allen Avenue, Ikeja"
                    />
                  </div>
                </label>

                <div className="form-grid-2">
                  <label>
                    Recipient name
                    <div className="field">
                      <input
                        required
                        value={recipientName}
                        onChange={(e) => setRecipientName(e.target.value)}
                        placeholder="Ada Okafor"
                      />
                    </div>
                  </label>
                  <label>
                    Recipient phone
                    <div className="field">
                      <input
                        required
                        minLength={7}
                        value={recipientPhone}
                        onChange={(e) => setRecipientPhone(e.target.value)}
                        placeholder="+2348000000000"
                      />
                    </div>
                  </label>
                </div>

                <label>
                  Package category
                  <div className="field">
                    <select
                      value={packageCategory}
                      onChange={(e) =>
                        setPackageCategory(e.target.value as 'documents' | 'food' | 'parcel' | 'electronics')
                      }
                    >
                      <option value="parcel">Parcel</option>
                      <option value="documents">Documents</option>
                      <option value="food">Food</option>
                      <option value="electronics">Electronics</option>
                    </select>
                  </div>
                </label>

                <button
                  type="submit"
                  className="primary-button modal-submit"
                  disabled={busy || (!orgId && !activeOrgId && organizations.length === 0)}
                >
                  {busy ? 'Booking shipment...' : 'Confirm shipment booking'}
                </button>
              </>
            )}
          </form>
        )}

        {step === 'confirmed' && createdShipment && (
          <div className="confirmation-box">
            <CheckCircle2 size={34} className="confirm-icon" />
            <p className="eyebrow">SHIPMENT CREATED</p>
            <h2>{createdShipment.tracking_number}</h2>
            <div className="confirm-meta">
              <StatusPill status={createdShipment.status} />
              <span>Waybill: {createdShipment.waybill_number}</span>
              <span>Amount: {formatMoney(createdShipment.amount_minor, createdShipment.currency)}</span>
            </div>
            <div className="code-chip">
              <small>QR Verification Code</small>
              <code>{createdShipment.qr_verification_code}</code>
            </div>
            <button type="button" className="primary-button modal-submit" onClick={onClose}>
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
