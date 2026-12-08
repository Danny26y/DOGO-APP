import { useCallback, useEffect, useState } from 'react'
import {
  Building2,
  FileCheck2,
  MapPin,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  Users,
} from 'lucide-react'
import { authApi, customersApi, organizationsApi } from '../api/endpoints'
import { useAuth } from '../context/authContextValue'
import type {
  CustomerAddressResponse,
  IdentityDocType,
  IdentitySubmissionResponse,
  OrganizationMemberResponse,
  OrganizationRole,
  OrganizationType,
  VerificationTermsResponse,
} from '../types/api'
import { formatDateTime } from '../utils/format'
import { Banner, EmptyState, KeyValueGrid, StatusPill } from './ui'

type VerifTab = 'profile' | 'addresses' | 'identity' | 'orgs'

export function VerificationScreen({ onRequireAuth }: { onRequireAuth: () => void }) {
  const { user, organizations, activeOrgId, setActiveOrgId, refreshAccount } = useAuth()
  const [tab, setTab] = useState<VerifTab>('profile')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Profile
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')

  // Addresses
  const [addresses, setAddresses] = useState<CustomerAddressResponse[]>([])
  const [addrLabel, setAddrLabel] = useState('Home')
  const [addrRecipient, setAddrRecipient] = useState('')
  const [addrPhone, setAddrPhone] = useState('')
  const [addrLine1, setAddrLine1] = useState('')
  const [addrCity, setAddrCity] = useState('')
  const [addrState, setAddrState] = useState('')
  const [addrCountry, setAddrCountry] = useState('NG')
  const [addrInstructions, setAddrInstructions] = useState('')
  const [addrDefault, setAddrDefault] = useState(true)

  // Terms & ID submission
  const [terms, setTerms] = useState<VerificationTermsResponse | null>(null)
  const [acceptTermsChecked, setAcceptTermsChecked] = useState(false)
  const [acceptPrivacyChecked, setAcceptPrivacyChecked] = useState(false)
  const [docType, setDocType] = useState<IdentityDocType>('national_id')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [lastSubmission, setLastSubmission] = useState<IdentitySubmissionResponse | null>(null)

  // Organizations & members
  const [newOrgName, setNewOrgName] = useState('')
  const [newOrgType, setNewOrgType] = useState<OrganizationType>('business')
  const [renameOrgName, setRenameOrgName] = useState('')
  const [members, setMembers] = useState<OrganizationMemberResponse[]>([])
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState<Exclude<OrganizationRole, 'owner'>>('member')

  const selectedOrg = organizations.find((o) => o.id === activeOrgId) ?? organizations[0] ?? null

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled && user) {
        setFullName(user.full_name ?? '')
        setPhone(user.phone ?? '')
      }
    })
    return () => {
      cancelled = true
    }
  }, [user])

  const loadVerificationData = useCallback(async () => {
    if (!user) return
    try {
      const [addrs, termsRes] = await Promise.all([
        customersApi.listAddresses(),
        customersApi.getVerificationTerms(),
      ])
      setAddresses(addrs)
      setTerms(termsRes)
    } catch {
      // Handled per-action
    }
  }, [user])

  const loadMembers = useCallback(async () => {
    if (!user || !selectedOrg || !['owner', 'admin'].includes(selectedOrg.role)) {
      setMembers([])
      return
    }
    try {
      setMembers(await organizationsApi.listMembers(selectedOrg.id))
    } catch {
      setMembers([])
    }
  }, [user, selectedOrg])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) void loadVerificationData()
    })
    return () => {
      cancelled = true
    }
  }, [loadVerificationData])

  useEffect(() => {
    let cancelled = false
    queueMicrotask(() => {
      if (!cancelled) {
        setRenameOrgName(selectedOrg?.name ?? '')
        void loadMembers()
      }
    })
    return () => {
      cancelled = true
    }
  }, [selectedOrg, loadMembers])

  if (!user) {
    return (
      <section className="content-panel panel">
        <div className="page-title-row">
          <div>
            <p className="eyebrow">ACCOUNT &amp; VERIFICATION</p>
            <h1>Verification &amp; Organizations</h1>
          </div>
        </div>
        <EmptyState
          icon={<UserRound size={24} />}
          title="Sign in to manage your profile and verification"
          description="Update contact details, saved delivery addresses, consent terms, identity documents, and organizations."
          action={
            <button className="primary-button" onClick={onRequireAuth}>
              Sign in
            </button>
          }
        />
      </section>
    )
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await authApi.updateMe({
        full_name: fullName.trim() || null,
        phone: phone.trim() || null,
      })
      await refreshAccount()
      setNotice('Profile saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile')
    } finally {
      setBusy(false)
    }
  }

  const handleRequestOtp = async () => {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await authApi.requestEmailOtp(user.email)
      setNotice('OTP requested if email verification is enabled and pending.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request OTP')
    } finally {
      setBusy(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await authApi.verifyEmailOtp(user.email, otpCode.trim())
      setOtpCode('')
      setNotice('Email verified.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify code')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateAddress = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await customersApi.createAddress({
        label: addrLabel.trim(),
        recipient_name: addrRecipient.trim(),
        recipient_phone: addrPhone.trim(),
        address_line1: addrLine1.trim(),
        city: addrCity.trim(),
        state: addrState.trim(),
        country_code: addrCountry.trim().toUpperCase(),
        delivery_instructions: addrInstructions.trim() || null,
        is_default: addrDefault,
      })
      setAddrRecipient('')
      setAddrPhone('')
      setAddrLine1('')
      setAddrCity('')
      setAddrState('')
      setAddrInstructions('')
      await loadVerificationData()
      setNotice('Delivery address saved.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save address')
    } finally {
      setBusy(false)
    }
  }

  const handleSetDefaultAddress = async (addressId: string) => {
    setBusy(true)
    setError(null)
    try {
      await customersApi.updateAddress(addressId, { is_default: true })
      await loadVerificationData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update default address')
    } finally {
      setBusy(false)
    }
  }

  const handleDeleteAddress = async (addressId: string) => {
    setBusy(true)
    setError(null)
    try {
      await customersApi.deleteAddress(addressId)
      await loadVerificationData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete address')
    } finally {
      setBusy(false)
    }
  }

  const handleAcceptTerms = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!terms?.terms_version || !terms.privacy_policy_version) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await customersApi.acceptVerificationTerms(terms.terms_version, terms.privacy_policy_version)
      setTerms(updated)
      setNotice('Verification terms and privacy policy acceptance recorded.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept terms')
    } finally {
      setBusy(false)
    }
  }

  const handleUploadIdentity = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!docFile) {
      setError('Select a PDF, JPEG, or PNG file (max 5 MiB).')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const submission = await customersApi.submitIdentityDocument(docType, docFile)
      setLastSubmission(submission)
      setDocFile(null)
      setNotice('Identity document submitted for manual platform review.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload identity document')
    } finally {
      setBusy(false)
    }
  }

  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const org = await organizationsApi.create(newOrgName.trim(), newOrgType)
      setNewOrgName('')
      await refreshAccount()
      setActiveOrgId(org.id)
      setNotice(`Organization "${org.name}" created.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create organization')
    } finally {
      setBusy(false)
    }
  }

  const handleRenameOrg = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrg) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await organizationsApi.rename(selectedOrg.id, renameOrgName.trim())
      await refreshAccount()
      setNotice('Organization renamed.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to rename organization')
    } finally {
      setBusy(false)
    }
  }

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedOrg) return
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await organizationsApi.addMember(selectedOrg.id, memberEmail.trim(), memberRole)
      setMemberEmail('')
      await loadMembers()
      setNotice('Organization member added.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add member')
    } finally {
      setBusy(false)
    }
  }

  const handleUpdateMemberRole = async (memberUserId: string, role: Exclude<OrganizationRole, 'owner'>) => {
    if (!selectedOrg) return
    setBusy(true)
    setError(null)
    try {
      await organizationsApi.updateMemberRole(selectedOrg.id, memberUserId, role)
      await loadMembers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update member role')
    } finally {
      setBusy(false)
    }
  }

  const handleRemoveMember = async (memberUserId: string) => {
    if (!selectedOrg) return
    setBusy(true)
    setError(null)
    try {
      await organizationsApi.removeMember(selectedOrg.id, memberUserId)
      await loadMembers()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove member')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">ACCOUNT &amp; COMPLIANCE</p>
          <h1>Verification &amp; Account</h1>
        </div>
        <span className="muted-caption">{user.email}</span>
      </div>

      <div className="subtabs" role="tablist">
        <button className={tab === 'profile' ? 'subtab active' : 'subtab'} onClick={() => setTab('profile')}>
          <UserRound size={14} /> Profile &amp; Email
        </button>
        <button className={tab === 'addresses' ? 'subtab active' : 'subtab'} onClick={() => setTab('addresses')}>
          <MapPin size={14} /> Saved addresses ({addresses.length})
        </button>
        <button className={tab === 'identity' ? 'subtab active' : 'subtab'} onClick={() => setTab('identity')}>
          <ShieldCheck size={14} /> Terms &amp; ID review
        </button>
        <button className={tab === 'orgs' ? 'subtab active' : 'subtab'} onClick={() => setTab('orgs')}>
          <Building2 size={14} /> Organizations ({organizations.length})
        </button>
      </div>

      {error && <Banner tone="error" message={error} onDismiss={() => setError(null)} />}
      {notice && <Banner tone="success" message={notice} onDismiss={() => setNotice(null)} />}

      {tab === 'profile' && (
        <div className="split-grid">
          <form onSubmit={handleSaveProfile} className="subpanel stack-form">
            <p className="eyebrow">CUSTOMER PROFILE</p>
            <h3>Personal details</h3>
            <label>
              Account email (read-only)
              <div className="field">
                <input value={user.email} disabled />
              </div>
            </label>
            <label>
              Full name
              <div className="field">
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Required for delivery agent applications"
                />
              </div>
            </label>
            <label>
              Phone number
              <div className="field">
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+2348000000000"
                />
              </div>
            </label>
            <button type="submit" className="primary-button" disabled={busy}>
              {busy ? 'Saving...' : 'Save profile'}
            </button>
          </form>

          <form onSubmit={handleVerifyOtp} className="subpanel stack-form">
            <p className="eyebrow">EMAIL OTP</p>
            <h3>Verify email address</h3>
            <p className="muted-caption">
              Email OTP verification applies when SMTP and `EMAIL_OTP_ENABLED=true` are configured on the server.
            </p>
            <button type="button" className="outline-button" onClick={handleRequestOtp} disabled={busy}>
              Request 6-digit OTP
            </button>
            <label>
              6-digit code
              <div className="field">
                <input
                  pattern="[0-9]{6}"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="123456"
                />
              </div>
            </label>
            <button type="submit" className="primary-button" disabled={busy || otpCode.length !== 6}>
              Verify OTP
            </button>
          </form>
        </div>
      )}

      {tab === 'addresses' && (
        <div className="split-grid">
          <form onSubmit={handleCreateAddress} className="subpanel stack-form">
            <p className="eyebrow">NEW ADDRESS</p>
            <h3>Add saved delivery address</h3>
            <div className="form-grid-2">
              <label>
                Label
                <div className="field">
                  <input required value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} />
                </div>
              </label>
              <label>
                Country code
                <div className="field">
                  <input
                    required
                    maxLength={2}
                    value={addrCountry}
                    onChange={(e) => setAddrCountry(e.target.value.toUpperCase())}
                  />
                </div>
              </label>
            </div>
            <div className="form-grid-2">
              <label>
                Recipient name
                <div className="field">
                  <input required value={addrRecipient} onChange={(e) => setAddrRecipient(e.target.value)} />
                </div>
              </label>
              <label>
                Recipient phone
                <div className="field">
                  <input
                    required
                    minLength={7}
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                  />
                </div>
              </label>
            </div>
            <label>
              Street address
              <div className="field">
                <input required minLength={3} value={addrLine1} onChange={(e) => setAddrLine1(e.target.value)} />
              </div>
            </label>
            <div className="form-grid-2">
              <label>
                City
                <div className="field">
                  <input required value={addrCity} onChange={(e) => setAddrCity(e.target.value)} />
                </div>
              </label>
              <label>
                State
                <div className="field">
                  <input required value={addrState} onChange={(e) => setAddrState(e.target.value)} />
                </div>
              </label>
            </div>
            <label>
              Delivery instructions (optional)
              <div className="field">
                <input value={addrInstructions} onChange={(e) => setAddrInstructions(e.target.value)} />
              </div>
            </label>
            <label className="checkbox-row">
              <input type="checkbox" checked={addrDefault} onChange={(e) => setAddrDefault(e.target.checked)} />
              <span>Set as default delivery address</span>
            </label>
            <button type="submit" className="primary-button" disabled={busy}>
              <Plus size={15} /> Save address
            </button>
          </form>

          <div className="subpanel">
            <p className="eyebrow">ADDRESS BOOK</p>
            <h3>Saved addresses</h3>
            {addresses.length === 0 ? (
              <p className="muted-caption">No saved addresses yet.</p>
            ) : (
              <div className="stack-list">
                {addresses.map((a) => (
                  <div key={a.id} className="detail-card">
                    <div className="detail-card-head">
                      <strong>{a.label}</strong>
                      <div className="pill-group">
                        {a.is_default && <StatusPill status="active" label="Default" />}
                        {!a.is_default && (
                          <button
                            type="button"
                            className="outline-button small"
                            onClick={() => void handleSetDefaultAddress(a.id)}
                          >
                            Make default
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-button"
                          onClick={() => void handleDeleteAddress(a.id)}
                          aria-label="Delete address"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    <p className="muted-caption">
                      {a.recipient_name} ({a.recipient_phone})
                    </p>
                    <p className="muted-caption">
                      {a.address_line1}, {a.city}, {a.state}, {a.country_code}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'identity' && (
        <div className="split-grid">
          <div className="subpanel stack-form">
            <p className="eyebrow">VERIFICATION CONSENT</p>
            <h3>Terms &amp; Privacy Policy</h3>
            {!terms ? (
              <p className="muted-caption">Loading terms configuration...</p>
            ) : !terms.configured ? (
              <Banner
                tone="info"
                message="Customer verification terms and privacy policy URLs are not configured yet pending management approval."
              />
            ) : (
              <form onSubmit={handleAcceptTerms} className="stack-form">
                <KeyValueGrid
                  items={[
                    { label: 'Terms version', value: terms.terms_version },
                    { label: 'Privacy version', value: terms.privacy_policy_version },
                    {
                      label: 'Status',
                      value: (
                        <StatusPill
                          status={terms.accepted_current_versions ? 'approved' : 'pending'}
                          label={terms.accepted_current_versions ? 'Accepted' : 'Pending acceptance'}
                        />
                      ),
                    },
                  ]}
                />
                {!terms.accepted_current_versions && (
                  <>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={acceptTermsChecked}
                        onChange={(e) => setAcceptTermsChecked(e.target.checked)}
                        required
                      />
                      <span>
                        I accept the{' '}
                        <a href={terms.terms_url ?? '#'} target="_blank" rel="noreferrer" className="inline-link">
                          Verification Terms
                        </a>
                      </span>
                    </label>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={acceptPrivacyChecked}
                        onChange={(e) => setAcceptPrivacyChecked(e.target.checked)}
                        required
                      />
                      <span>
                        I acknowledge the{' '}
                        <a
                          href={terms.privacy_policy_url ?? '#'}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-link"
                        >
                          Privacy Policy
                        </a>
                      </span>
                    </label>
                    <button
                      type="submit"
                      className="primary-button"
                      disabled={busy || !acceptTermsChecked || !acceptPrivacyChecked}
                    >
                      Record acceptance
                    </button>
                  </>
                )}
                {terms.accepted_at && (
                  <small className="muted-caption">Accepted at {formatDateTime(terms.accepted_at)}</small>
                )}
              </form>
            )}
          </div>

          <form onSubmit={handleUploadIdentity} className="subpanel stack-form">
            <p className="eyebrow">CUSTOMER IDENTITY REVIEW</p>
            <h3>Submit identity document</h3>
            <p className="muted-caption">Upload a raw PDF, JPEG, or PNG document (max 5 MiB) for manual admin review.</p>
            <label>
              Document type
              <div className="field">
                <FileCheck2 size={16} />
                <select value={docType} onChange={(e) => setDocType(e.target.value as IdentityDocType)}>
                  <option value="national_id">National ID</option>
                  <option value="passport">Passport</option>
                  <option value="drivers_license">Driver&apos;s License</option>
                  <option value="voters_card">Voter&apos;s Card</option>
                </select>
              </div>
            </label>
            <label className="outline-button file-pill" style={{ justifyContent: 'center' }}>
              <Upload size={15} /> {docFile ? docFile.name : 'Choose PDF / JPG / PNG'}
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                hidden
              />
            </label>
            <button type="submit" className="primary-button" disabled={busy || !docFile}>
              {busy ? 'Uploading...' : 'Submit for review'}
            </button>
            {lastSubmission && (
              <div className="detail-card">
                <KeyValueGrid
                  items={[
                    { label: 'Submission ID', value: lastSubmission.id.slice(0, 8) },
                    { label: 'Document', value: lastSubmission.document_type },
                    { label: 'Status', value: <StatusPill status={lastSubmission.status} /> },
                  ]}
                />
              </div>
            )}
          </form>
        </div>
      )}

      {tab === 'orgs' && (
        <div className="split-grid">
          <div className="subpanel stack-form">
            <p className="eyebrow">CREATE ORGANIZATION</p>
            <h3>New merchant or business workspace</h3>
            <form onSubmit={handleCreateOrg} className="stack-form">
              <label>
                Organization name
                <div className="field">
                  <Building2 size={16} />
                  <input
                    required
                    minLength={2}
                    value={newOrgName}
                    onChange={(e) => setNewOrgName(e.target.value)}
                    placeholder="Acme Logistics Ltd"
                  />
                </div>
              </label>
              <label>
                Type
                <div className="field">
                  <select value={newOrgType} onChange={(e) => setNewOrgType(e.target.value as OrganizationType)}>
                    <option value="business">Business</option>
                    <option value="enterprise">Enterprise</option>
                    <option value="individual">Individual</option>
                  </select>
                </div>
              </label>
              <button type="submit" className="primary-button" disabled={busy}>
                <Plus size={15} /> Create organization
              </button>
            </form>

            {organizations.length > 0 && (
              <div className="stack-list" style={{ marginTop: 18 }}>
                <p className="eyebrow">YOUR MEMBERSHIPS</p>
                {organizations.map((org) => (
                  <button
                    key={org.id}
                    type="button"
                    className={`select-card ${selectedOrg?.id === org.id ? 'active' : ''}`}
                    onClick={() => setActiveOrgId(org.id)}
                  >
                    <div>
                      <strong>{org.name}</strong>
                      <small className="muted-caption">{org.organization_type}</small>
                    </div>
                    <StatusPill status="active" label={org.role} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="subpanel stack-form">
            <p className="eyebrow">ORGANIZATION SETTINGS &amp; STAFF</p>
            <h3>{selectedOrg ? selectedOrg.name : 'Select an organization'}</h3>
            {selectedOrg ? (
              <>
                {['owner', 'admin'].includes(selectedOrg.role) && (
                  <form onSubmit={handleRenameOrg} className="inline-row">
                    <div className="field" style={{ flex: 1 }}>
                      <input
                        required
                        minLength={2}
                        value={renameOrgName}
                        onChange={(e) => setRenameOrgName(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="outline-button" disabled={busy}>
                      Rename
                    </button>
                  </form>
                )}

                {selectedOrg.role === 'owner' && (
                  <form onSubmit={handleAddMember} className="stack-form" style={{ marginTop: 12 }}>
                    <p className="eyebrow">ADD ACTIVE ACCOUNT</p>
                    <div className="inline-row">
                      <div className="field" style={{ flex: 1 }}>
                        <Users size={15} />
                        <input
                          type="email"
                          required
                          value={memberEmail}
                          onChange={(e) => setMemberEmail(e.target.value)}
                          placeholder="staff@company.com"
                        />
                      </div>
                      <select
                        className="compact-select"
                        value={memberRole}
                        onChange={(e) => setMemberRole(e.target.value as Exclude<OrganizationRole, 'owner'>)}
                      >
                        <option value="member">member</option>
                        <option value="merchant_staff">merchant_staff</option>
                        <option value="enterprise_user">enterprise_user</option>
                        <option value="admin">admin</option>
                      </select>
                      <button type="submit" className="primary-button small" disabled={busy}>
                        Add
                      </button>
                    </div>
                  </form>
                )}

                {['owner', 'admin'].includes(selectedOrg.role) ? (
                  <div className="simple-list" style={{ marginTop: 12 }}>
                    {members.map((m) => (
                      <div key={m.user_id} className="simple-row">
                        <span>{m.email}</span>
                        {selectedOrg.role === 'owner' && m.role !== 'owner' ? (
                          <div className="inline-actions">
                            <select
                              className="compact-select"
                              value={m.role}
                              onChange={(e) =>
                                void handleUpdateMemberRole(
                                  m.user_id,
                                  e.target.value as Exclude<OrganizationRole, 'owner'>,
                                )
                              }
                            >
                              <option value="member">member</option>
                              <option value="merchant_staff">merchant_staff</option>
                              <option value="enterprise_user">enterprise_user</option>
                              <option value="admin">admin</option>
                            </select>
                            <button
                              type="button"
                              className="icon-button"
                              onClick={() => void handleRemoveMember(m.user_id)}
                              aria-label="Remove member"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ) : (
                          <StatusPill status="active" label={m.role} />
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="muted-caption">Only organization owners and admins can inspect and manage members.</p>
                )}
              </>
            ) : (
              <p className="muted-caption">Create an organization on the left to manage storefront &amp; dispatch staff.</p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
