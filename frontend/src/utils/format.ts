export function formatMoney(amountMinor: number, currency = 'NGN'): string {
  const major = amountMinor / 100
  const symbol = currency === 'NGN' ? '₦' : `${currency} `
  try {
    if (currency === 'NGN') {
      return `₦${major.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    }
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(major)
  } catch {
    return `${symbol}${major.toFixed(2)}`
  }
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function formatLabel(raw: string | null | undefined): string {
  if (!raw) return '—'
  return raw
    .replaceAll('_', ' ')
    .replaceAll(':', ' · ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

export function statusTone(status: string | null | undefined): 'success' | 'info' | 'warning' | 'danger' {
  const s = (status ?? '').toLowerCase()
  if (['delivered', 'paid', 'succeeded', 'active', 'online', 'approved', 'completed', 'accepted', 'handed_to_rider', 'ready', 'live'].includes(s)) {
    return 'success'
  }
  if (['awaiting_payment', 'pending', 'paid_needs_review', 'busy', 'assigned', 'requested', 'preparing', 'ready_for_pickup'].includes(s)) {
    return 'warning'
  }
  if (['cancelled', 'failed', 'suspended', 'rejected', 'declined', 'exception', 'offline', 'not_ready'].includes(s)) {
    return 'danger'
  }
  return 'info'
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `dogo-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`
}
