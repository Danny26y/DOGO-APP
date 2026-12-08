import type { ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { formatLabel, statusTone } from '../utils/format'

export function StatusPill({ status, label }: { status: string; label?: string }) {
  const tone = statusTone(status)
  return <span className={`status-pill ${tone}`}>{label ?? formatLabel(status)}</span>
}

export function Banner({
  tone = 'info',
  title,
  message,
  onDismiss,
}: {
  tone?: 'error' | 'success' | 'info'
  title?: string
  message: string
  onDismiss?: () => void
}) {
  const Icon = tone === 'error' ? AlertCircle : tone === 'success' ? CheckCircle2 : Info
  return (
    <div className={`banner ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon size={16} className="banner-icon" />
      <div className="banner-body">
        {title && <strong>{title}</strong>}
        <span>{message}</span>
      </div>
      {onDismiss && (
        <button type="button" className="banner-close" onClick={onDismiss} aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && <div className="empty-action">{action}</div>}
    </div>
  )
}

export function KeyValueGrid({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <div className="kv-grid">
      {items.map((item) => (
        <div className="kv-item" key={item.label}>
          <span className="kv-label">{item.label}</span>
          <strong className="kv-value">{item.value}</strong>
        </div>
      ))}
    </div>
  )
}
