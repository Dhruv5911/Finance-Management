import React from 'react'
import { ScanSearch, Sparkles, CalendarCheck2 } from 'lucide-react'
import '../authvisual.css'

/** Background layer of the login page. The login box sits centered on top of it. */
export default function AuthVisual() {
  return (
    <section className="au-visual av" aria-hidden="true">
      <div className="av-grid" />
      <div className="av-watermark">FINANCE</div>

      <div className="av-brand">Fin<em>AI</em></div>

      <div className="av-chips">
        <div><ScanSearch size={16} /><b>100%</b><small>grounded in your data</small></div>
        <div><Sparkles size={16} /><b>15+</b><small>spending insights</small></div>
        <div><CalendarCheck2 size={16} /><b>1-day</b><small>personalised budget</small></div>
      </div>
    </section>
  )
}