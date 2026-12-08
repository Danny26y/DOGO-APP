import { useEffect, useState } from 'react'
import { Activity, ChevronDown, ChevronRight, CircleHelp, RefreshCw } from 'lucide-react'
import { healthApi } from '../api/endpoints'
import { StatusPill } from './ui'

const FAQS = [
  {
    q: 'How are delivery prices calculated?',
    a: 'Delivery quotes are calculated exclusively from approved platform pricing rules matching your origin zone, destination zone, delivery tier, and parcel weight in kilograms. Each quote remains valid for 15 minutes and can be redeemed once.',
  },
  {
    q: 'How is Paystack payment confirmed for Marketplace orders?',
    a: 'Orders start in awaiting_payment status. Redirecting back from Paystack checkout does not confirm payment; the backend verifies the signed Paystack webhook event before marking the order paid, reserving inventory, and creating merchant fulfillments.',
  },
  {
    q: 'When can I cancel an order?',
    a: 'Unpaid orders in awaiting_payment status can be cancelled with a recorded reason and no fee. Paid-order refunds and post-dispatch cancellation windows depend on approved platform policy.',
  },
  {
    q: 'How does proof of delivery work?',
    a: 'Delivery completion requires an explicit proof method (OTP, photo, or signature) and reference recorded by an active assigned rider or platform operations.',
  },
  {
    q: 'What is required to become a rider or driver?',
    a: 'Complete your full name and phone number in Verification > Profile, submit a Rider or Driver application, wait for platform admin activation, and toggle yourself online to receive dispatch assignments.',
  },
]

export function HelpScreen() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const [liveStatus, setLiveStatus] = useState<string>('checking')
  const [readyStatus, setReadyStatus] = useState<string>('checking')
  const [checking, setChecking] = useState(false)

  const checkHealth = async () => {
    setChecking(true)
    try {
      const live = await healthApi.live()
      setLiveStatus(live.status)
    } catch {
      setLiveStatus('unreachable')
    }
    try {
      const ready = await healthApi.ready()
      setReadyStatus(ready.status)
    } catch {
      setReadyStatus('not_ready')
    }
    setChecking(false)
  }

  useEffect(() => {
    let cancelled = false
    Promise.allSettled([healthApi.live(), healthApi.ready()]).then(([liveRes, readyRes]) => {
      if (cancelled) return
      setLiveStatus(liveRes.status === 'fulfilled' ? liveRes.value.status : 'unreachable')
      setReadyStatus(readyRes.status === 'fulfilled' ? readyRes.value.status : 'not_ready')
    })
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="content-panel panel">
      <div className="page-title-row">
        <div>
          <p className="eyebrow">SUPPORT &amp; DIAGNOSTICS</p>
          <h1>How can we help?</h1>
        </div>
        <button className="outline-button" onClick={checkHealth} disabled={checking}>
          <RefreshCw size={15} /> {checking ? 'Checking...' : 'Check API health'}
        </button>
      </div>

      <div className="health-strip">
        <div className="health-item">
          <Activity size={16} />
          <span>API Process (`/health/live`)</span>
          <StatusPill status={liveStatus} />
        </div>
        <div className="health-item">
          <Activity size={16} />
          <span>Database (`/health/ready`)</span>
          <StatusPill status={readyStatus} />
        </div>
      </div>

      <div className="help-list">
        {FAQS.map((faq, idx) => {
          const isOpen = openIndex === idx
          return (
            <div key={faq.q} className="faq-item">
              <button
                type="button"
                className="faq-trigger"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                aria-expanded={isOpen}
              >
                <span>
                  <CircleHelp size={18} /> {faq.q}
                </span>
                {isOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
              </button>
              {isOpen && <p className="faq-answer">{faq.a}</p>}
            </div>
          )
        })}
      </div>
    </section>
  )
}
