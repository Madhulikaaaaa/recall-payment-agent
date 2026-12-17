import { useEffect, useRef, useState, useMemo } from 'react'
import { Brain, ChevronRight, Circle, Layers, Zap, Users, Handshake, Banknote, XCircle, Megaphone, Eye, Sparkles } from 'lucide-react'
import { buildGraph, brainStats } from './brain.js'
import { segmentOf } from './playbook.js'
import { behaviourScore } from './score.js'
import { today } from './store.js'

// ── Simple force-directed layout ────────────────────────────────────
function forceLayout(nodes, edges, width, height) {
  const cx = width / 2, cy = height / 2
  const positions = {}

  const brain = nodes.find(n => n.type === 'brain')
  if (brain) positions[brain.id] = { x: cx, y: cy }

  const custs = nodes.filter(n => n.type === 'customer')
  const r1 = Math.min(width, height) * 0.28
  custs.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / custs.length - Math.PI / 2
    positions[n.id] = { x: cx + r1 * Math.cos(angle), y: cy + r1 * Math.sin(angle) }
  })

  const rest = nodes.filter(n => n.type !== 'brain' && n.type !== 'customer')
  const r2 = Math.min(width, height) * 0.44
  for (const n of rest) {
    const parentEdge = edges.find(e => e.to === n.id)
    if (parentEdge && positions[parentEdge.from]) {
      const p = positions[parentEdge.from]
      const jitter = () => (Math.random() - 0.5) * 60
      const angle = Math.atan2(p.y - cy, p.x - cx)
      positions[n.id] = {
        x: cx + r2 * Math.cos(angle) + jitter(),
        y: cy + r2 * Math.sin(angle) + jitter(),
      }
    } else {
      positions[n.id] = {
        x: cx + (Math.random() - 0.5) * width * 0.6,
        y: cy + (Math.random() - 0.5) * height * 0.6,
      }
    }
  }

  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]))
  for (let iter = 0; iter < 80; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = positions[nodes[i].id], b = positions[nodes[j].id]
        if (!a || !b) continue
        const dx = b.x - a.x, dy = b.y - a.y
        const dist = Math.max(Math.sqrt(dx * dx + dy * dy), 1)
        const force = 800 / (dist * dist)
        const fx = (dx / dist) * force, fy = (dy / dist) * force
        if (nodes[i].type !== 'brain') { a.x -= fx; a.y -= fy }
        if (nodes[j].type !== 'brain') { b.x += fx; b.y += fy }
      }
    }
    for (const e of edges) {
      const a = positions[e.from], b = positions[e.to]
      if (!a || !b) continue
      const dx = b.x - a.x, dy = b.y - a.y
      const dist = Math.sqrt(dx * dx + dy * dy)
      const ideal = e.from === 'brain' ? r1 : 90
      const force = (dist - ideal) * 0.01
      const fx = (dx / Math.max(dist, 1)) * force, fy = (dy / Math.max(dist, 1)) * force
      if (nodeMap[e.from]?.type !== 'brain') { a.x += fx; a.y += fy }
      if (nodeMap[e.to]?.type !== 'brain') { b.x += fx; b.y += fy }
    }
    for (const id in positions) {
      const p = positions[id]
      p.x = Math.max(60, Math.min(width - 60, p.x))
      p.y = Math.max(40, Math.min(height - 40, p.y))
    }
  }

  return positions
}

// ── Colour lookup ───────────────────────────────────────────────────
const FILL = {
  brain:    { bg: '#f0eaf8', border: '#7c5cbf', icon: '🧠' },
  customer: { bg: '#e8e0f0', border: '#7c5cbf', icon: '👤' },
  invoice:  { bg: '#dde8f8', border: '#4a7ec2', icon: '📄' },
  promise:  { bg: '#fef3d0', border: '#c4960a', icon: '🤝' },
  payment:  { bg: '#d4f4dd', border: '#2d9a4e', icon: '💰' },
  strategy: { bg: '#fde0e8', border: '#c24a6e', icon: '📢' },
  outcome:  { bg: '#f0e8d4', border: '#9a7a2d', icon: '⚠️' },
  missed:   { bg: '#fdd', border: '#c44', icon: '❌' },
}

const RADIUS = { brain: 32, customer: 24, invoice: 16, promise: 14, payment: 14, strategy: 18, outcome: 16, missed: 14 }

const STAT_META = [
  { key: 'customers',  label: 'Customers',  Icon: Users,     accent: '#7c5cbf', accentBg: '#f0eaf8' },
  { key: 'promises',   label: 'Promises',   Icon: Handshake, accent: '#c4960a', accentBg: '#fef3d0' },
  { key: 'payments',   label: 'Payments',   Icon: Banknote,  accent: '#2d9a4e', accentBg: '#d4f4dd' },
  { key: 'missed',     label: 'Missed',     Icon: XCircle,   accent: '#c44',    accentBg: '#fdd' },
  { key: 'strategies', label: 'Strategies', Icon: Megaphone, accent: '#c24a6e', accentBg: '#fde0e8' },
]

const FILTERS = [
  ['all', 'All nodes'],
  ['customer', 'Customers'],
  ['promise', 'Promises'],
  ['payment', 'Payments'],
  ['missed', 'Missed'],
  ['strategy', 'Strategies'],
]

// ── Component ───────────────────────────────────────────────────────
export default function MemoryBrain({ customers, onNavigate }) {
  const svgRef = useRef(null)
  const [selected, setSelected] = useState(null)
  const [hovering, setHovering] = useState(null)
  const [filter, setFilter] = useState('all')

  const graph = useMemo(() => buildGraph(customers), [customers])
  const stats = useMemo(() => brainStats(customers), [customers])

  const W = 900, H = 600
  const positions = useMemo(() => forceLayout(graph.nodes, graph.edges, W, H), [graph])

  const filteredNodes = filter === 'all'
    ? graph.nodes
    : graph.nodes.filter(n => n.type === filter || n.type === 'brain' || (filter === 'customer' && n.type === 'customer'))

  const filteredIds = new Set(filteredNodes.map(n => n.id))
  const filteredEdges = graph.edges.filter(e => filteredIds.has(e.from) && filteredIds.has(e.to))

  const selectedNode = selected ? graph.nodes.find(n => n.id === selected) : null

  const selectedCustomer = selectedNode?.type === 'customer'
    ? customers.find(c => c.id === selectedNode.customerId)
    : null

  return (
    <div className="mbrain">
      {/* ── Hero header ── */}
      <header className="mbrain-hero">
        <div className="mbrain-hero-icon"><Sparkles size={22} /></div>
        <div>
          <h2>Business Memory Brain</h2>
          <p className="mono">Interactive knowledge graph &mdash; {stats.memories} memories across {stats.customers} customers</p>
        </div>
      </header>

      {/* ── Stats row ── */}
      <div className="mbrain-kpis">
        {STAT_META.map(({ key, label, Icon, accent, accentBg }) => (
          <div key={key} className="mbrain-kpi" style={{ '--k-accent': accent, '--k-bg': accentBg }}>
            <div className="mbrain-kpi-icon"><Icon size={16} /></div>
            <span className="mbrain-kpi-n">{stats[key]}</span>
            <span className="mbrain-kpi-l">{label}</span>
          </div>
        ))}
      </div>

      {/* ── Filters ── */}
      <div className="mbrain-pills">
        {FILTERS.map(([key, label]) => (
          <button key={key} className={filter === key ? 'on' : ''} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      {/* ── Graph + Inspector ── */}
      <div className="mbrain-grid">
        <div className="mbrain-canvas">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="mbrain-svg">
            <defs>
              <radialGradient id="bg-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#f0eaf8" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#fffdf9" stopOpacity="0" />
              </radialGradient>
              <marker id="arrow" viewBox="0 0 10 7" refX="10" refY="3.5" markerWidth="8" markerHeight="6" orient="auto">
                <polygon points="0 0, 10 3.5, 0 7" fill="#ccc" />
              </marker>
            </defs>

            <circle cx={W/2} cy={H/2} r={260} fill="url(#bg-glow)" />

            {filteredEdges.map((e, i) => {
              const from = positions[e.from], to = positions[e.to]
              if (!from || !to) return null
              const isHover = hovering === e.from || hovering === e.to
              const isSelected = selected === e.from || selected === e.to
              return (
                <line key={i}
                  x1={from.x} y1={from.y} x2={to.x} y2={to.y}
                  stroke={isSelected ? '#7c5cbf' : isHover ? '#999' : '#ddd'}
                  strokeWidth={isSelected ? 2 : 1}
                  markerEnd="url(#arrow)"
                  opacity={isSelected ? 1 : isHover ? 0.8 : 0.4}
                />
              )
            })}

            {filteredNodes.map(n => {
              const pos = positions[n.id]
              if (!pos) return null
              const style = FILL[n.type] || FILL.customer
              const r = RADIUS[n.type] || 16
              const isHover = hovering === n.id
              const isSel = selected === n.id

              return (
                <g key={n.id}
                  transform={`translate(${pos.x},${pos.y})`}
                  onMouseEnter={() => setHovering(n.id)}
                  onMouseLeave={() => setHovering(null)}
                  onClick={() => setSelected(selected === n.id ? null : n.id)}
                  style={{ cursor: 'pointer' }}
                >
                  {(isSel || isHover) && (
                    <circle r={r + 8} fill={style.border} opacity={0.1} />
                  )}
                  <circle r={r + (isHover ? 3 : 0)} fill={style.bg} stroke={isSel ? '#222' : style.border}
                    strokeWidth={isSel ? 2.5 : 1.5} opacity={isSel || isHover ? 1 : 0.85}
                  />
                  <text textAnchor="middle" dy="0.35em" fontSize={r > 20 ? 14 : 11} fill={style.border} style={{ pointerEvents: 'none' }}>
                    {style.icon}
                  </text>
                  <text textAnchor="middle" dy={r + 14} fontSize={10} fill="#555" fontWeight={isSel ? 700 : 400} style={{ pointerEvents: 'none' }}>
                    {n.label.length > 14 ? n.label.slice(0, 12) + '\u2026' : n.label}
                  </text>
                </g>
              )
            })}
          </svg>
        </div>

        {/* ── Inspector ── */}
        <div className="mbrain-inspector">
          {selectedNode ? (
            <div className="mbrain-detail">
              <div className="mbrain-detail-head">
                <span className="mbrain-detail-badge" style={{ background: (FILL[selectedNode.type] || FILL.customer).bg, borderColor: (FILL[selectedNode.type] || FILL.customer).border }}>
                  {(FILL[selectedNode.type] || FILL.customer).icon}
                </span>
                <div>
                  <strong>{selectedNode.label}</strong>
                  <span className="mono">{selectedNode.type}</span>
                </div>
              </div>

              <p className="mbrain-detail-sub">{selectedNode.sub}</p>

              {selectedNode.type === 'customer' && selectedCustomer && (
                <>
                  <div className="mbrain-info">
                    <div className="mbrain-info-row"><span>Segment</span><span>{selectedNode.segment.label}</span></div>
                    <div className="mbrain-info-row"><span>Score</span><span>{selectedNode.score.score}/100</span></div>
                    <div className="mbrain-info-row"><span>Outstanding</span><span className="mbrain-amt">{'\u20B9'}{selectedNode.owing.toLocaleString('en-IN')}</span></div>
                  </div>

                  <div className="mbrain-section-label">Memory timeline</div>
                  <div className="mbrain-memories">
                    {selectedCustomer.events.length === 0 && <p className="muted">No memories recorded yet.</p>}
                    {selectedCustomer.events.slice().reverse().map((e, i) => (
                      <div key={i} className={'mbrain-mem mbrain-mem-' + e.type}>
                        <span className="mbrain-mem-date mono">{e.date}</span>
                        <span className="mbrain-mem-type">{e.type.replace('_', ' ')}</span>
                        {e.amount != null && <span className="mbrain-mem-amt">{'\u20B9'}{e.amount.toLocaleString('en-IN')}</span>}
                        {e.text && <span className="mbrain-mem-text">{e.text}</span>}
                        {e.strategy && <span className="mbrain-mem-strat">{e.strategy}</span>}
                      </div>
                    ))}
                  </div>

                  <button className="mbrain-open" onClick={() => onNavigate(selectedCustomer.id)}>
                    Open full profile <ChevronRight size={14} />
                  </button>
                </>
              )}

              {selectedNode.type === 'invoice' && (
                <div className="mbrain-info">
                  <div className="mbrain-info-row"><span>Due</span><span>{selectedNode.dueDate}</span></div>
                  <div className="mbrain-info-row"><span>Paid</span><span>{'\u20B9'}{(selectedNode.paid || 0).toLocaleString('en-IN')}</span></div>
                  <div className="mbrain-info-row"><span>Remaining</span><span>{'\u20B9'}{(selectedNode.remaining || 0).toLocaleString('en-IN')}</span></div>
                </div>
              )}

              {selectedNode.type === 'promise' && (
                <div className="mbrain-info">
                  <div className="mbrain-info-row"><span>Date</span><span>{selectedNode.date}</span></div>
                </div>
              )}

              {selectedNode.type === 'payment' && (
                <div className="mbrain-info">
                  <div className="mbrain-info-row"><span>Amount</span><span>{'\u20B9'}{(selectedNode.amount || 0).toLocaleString('en-IN')}</span></div>
                  <div className="mbrain-info-row"><span>Date</span><span>{selectedNode.date}</span></div>
                </div>
              )}
            </div>
          ) : (
            <div className="mbrain-empty">
              <div className="mbrain-empty-ring"><Eye size={24} /></div>
              <strong>Select a node</strong>
              <p>Click any node on the graph to inspect the memories behind it.</p>
              <p className="mono" style={{ marginTop: '0.6rem' }}>The graph visualizes Hindsight memory.<br />Hindsight remains the actual persistent memory system.</p>
            </div>
          )}
        </div>
      </div>

      {/* ── Legend ── */}
      <div className="mbrain-legend">
        <strong>Legend</strong>
        {Object.entries(FILL).filter(([k]) => k !== 'brain').map(([type, style]) => (
          <span key={type} className="mbrain-legend-item">
            <span className="mbrain-legend-dot" style={{ background: style.bg, borderColor: style.border }}>{style.icon}</span>
            {type.replace('_', ' ')}
          </span>
        ))}
      </div>
    </div>
  )
}
