import { useEffect, useRef, useState, useMemo } from 'react'
import { Brain, ChevronRight, Circle, Layers, Zap } from 'lucide-react'
import { buildGraph, brainStats } from './brain.js'
import { segmentOf } from './playbook.js'
import { behaviourScore } from './score.js'
import { today } from './store.js'

// ── Simple force-directed layout ────────────────────────────────────
function forceLayout(nodes, edges, width, height) {
  // Assign initial positions in concentric rings
  const cx = width / 2, cy = height / 2
  const positions = {}

  // Brain in centre
  const brain = nodes.find(n => n.type === 'brain')
  if (brain) positions[brain.id] = { x: cx, y: cy }

  // Customers in first ring
  const custs = nodes.filter(n => n.type === 'customer')
  const r1 = Math.min(width, height) * 0.28
  custs.forEach((n, i) => {
    const angle = (2 * Math.PI * i) / custs.length - Math.PI / 2
    positions[n.id] = { x: cx + r1 * Math.cos(angle), y: cy + r1 * Math.sin(angle) }
  })

  // Everything else in second ring, grouped near their parent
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

  // Simple force iterations
  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]))
  for (let iter = 0; iter < 80; iter++) {
    // Repulsion between all nodes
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
    // Attraction along edges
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
    // Keep in bounds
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

// ── Component ───────────────────────────────────────────────────────
export default function MemoryBrain({ customers, onNavigate }) {
  const svgRef = useRef(null)
  const [selected, setSelected] = useState(null)
  const [hovering, setHovering] = useState(null)
  const [filter, setFilter] = useState('all') // 'all', 'customer', 'promise', 'payment', 'strategy', 'missed'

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

  // Find memories for selected customer
  const selectedCustomer = selectedNode?.type === 'customer'
    ? customers.find(c => c.id === selectedNode.customerId)
    : null

  return (
    <div className="brain-page">
      <header className="brain-header">
        <Brain size={22} />
        <div>
          <h2>Business Memory Brain</h2>
          <p className="mono">Interactive knowledge graph — {stats.memories} memories across {stats.customers} customers</p>
        </div>
      </header>

      <div className="brain-stats">
        <div className="brain-stat"><span className="brain-stat-n">{stats.customers}</span><span className="brain-stat-l">Customers</span></div>
        <div className="brain-stat"><span className="brain-stat-n">{stats.promises}</span><span className="brain-stat-l">Promises</span></div>
        <div className="brain-stat"><span className="brain-stat-n">{stats.payments}</span><span className="brain-stat-l">Payments</span></div>
        <div className="brain-stat"><span className="brain-stat-n">{stats.missed}</span><span className="brain-stat-l">Missed</span></div>
        <div className="brain-stat"><span className="brain-stat-n">{stats.strategies}</span><span className="brain-stat-l">Strategies</span></div>
      </div>

      <div className="brain-filters">
        {[
          ['all', 'All nodes'],
          ['customer', 'Customers'],
          ['promise', 'Promises'],
          ['payment', 'Payments'],
          ['missed', 'Missed'],
          ['strategy', 'Strategies'],
        ].map(([key, label]) => (
          <button key={key} className={filter === key ? 'on' : ''} onClick={() => setFilter(key)}>{label}</button>
        ))}
      </div>

      <div className="brain-layout">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="brain-svg">
          <defs>
            <marker id="arrow" viewBox="0 0 10 7" refX="10" refY="3.5" markerWidth="8" markerHeight="6" orient="auto">
              <polygon points="0 0, 10 3.5, 0 7" fill="#bbb" />
            </marker>
          </defs>

          {/* Edges */}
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

          {/* Nodes */}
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
                <circle r={r + (isHover ? 4 : 0)} fill={style.bg} stroke={isSel ? '#222' : style.border}
                  strokeWidth={isSel ? 3 : 1.5} opacity={isSel || isHover ? 1 : 0.85}
                />
                <text textAnchor="middle" dy="0.35em" fontSize={r > 20 ? 14 : 11} fill={style.border} style={{ pointerEvents: 'none' }}>
                  {style.icon}
                </text>
                <text textAnchor="middle" dy={r + 14} fontSize={10} fill="#555" fontWeight={isSel ? 700 : 400} style={{ pointerEvents: 'none' }}>
                  {n.label.length > 14 ? n.label.slice(0, 12) + '…' : n.label}
                </text>
              </g>
            )
          })}
        </svg>

        {/* Inspector panel */}
        <div className="brain-inspector">
          {selectedNode ? (
            <div className="brain-detail">
              <div className="brain-detail-head">
                <span className="brain-detail-icon">{(FILL[selectedNode.type] || FILL.customer).icon}</span>
                <div>
                  <strong>{selectedNode.label}</strong>
                  <span className="mono">{selectedNode.type}</span>
                </div>
              </div>
              <p className="brain-detail-sub">{selectedNode.sub}</p>

              {selectedNode.type === 'customer' && selectedCustomer && (
                <>
                  <div className="brain-detail-row">
                    <span>Segment</span>
                    <span className={'tag ' + selectedNode.segment.tone}>{selectedNode.segment.label}</span>
                  </div>
                  <div className="brain-detail-row">
                    <span>Score</span>
                    <span className={'tag ' + selectedNode.score.band.tone}>{selectedNode.score.score}/100</span>
                  </div>
                  <div className="brain-detail-row">
                    <span>Outstanding</span>
                    <span>₹{selectedNode.owing.toLocaleString('en-IN')}</span>
                  </div>

                  <strong className="brain-detail-title">Memory timeline</strong>
                  <div className="brain-memories">
                    {selectedCustomer.events.length === 0 && <p className="muted">No memories recorded yet.</p>}
                    {selectedCustomer.events.slice().reverse().map((e, i) => (
                      <div key={i} className={'brain-mem brain-mem-' + e.type}>
                        <span className="brain-mem-date mono">{e.date}</span>
                        <span className="brain-mem-type">{e.type.replace('_', ' ')}</span>
                        {e.amount != null && <span className="brain-mem-amt">₹{e.amount.toLocaleString('en-IN')}</span>}
                        {e.text && <span className="brain-mem-text">{e.text}</span>}
                        {e.strategy && <span className="brain-mem-strat">{e.strategy}</span>}
                      </div>
                    ))}
                  </div>

                  <button className="brain-open" onClick={() => onNavigate(selectedCustomer.id)}>
                    Open full profile <ChevronRight size={14} />
                  </button>
                </>
              )}

              {selectedNode.type === 'invoice' && (
                <>
                  <div className="brain-detail-row"><span>Due</span><span>{selectedNode.dueDate}</span></div>
                  <div className="brain-detail-row"><span>Paid</span><span>₹{(selectedNode.paid || 0).toLocaleString('en-IN')}</span></div>
                  <div className="brain-detail-row"><span>Remaining</span><span>₹{(selectedNode.remaining || 0).toLocaleString('en-IN')}</span></div>
                </>
              )}

              {selectedNode.type === 'promise' && (
                <div className="brain-detail-row"><span>Date</span><span>{selectedNode.date}</span></div>
              )}

              {selectedNode.type === 'payment' && (
                <>
                  <div className="brain-detail-row"><span>Amount</span><span>₹{(selectedNode.amount || 0).toLocaleString('en-IN')}</span></div>
                  <div className="brain-detail-row"><span>Date</span><span>{selectedNode.date}</span></div>
                </>
              )}
            </div>
          ) : (
            <div className="brain-empty">
              <Layers size={28} />
              <p>Click any node to inspect the memories behind it.</p>
              <p className="mono">The graph visualizes Hindsight memory.<br />It is not a replacement — Hindsight remains the actual persistent memory system.</p>
            </div>
          )}
        </div>
      </div>

      <div className="brain-legend">
        <strong>Legend</strong>
        {Object.entries(FILL).filter(([k]) => k !== 'brain').map(([type, style]) => (
          <span key={type} className="brain-legend-item">
            <span className="brain-legend-dot" style={{ background: style.bg, borderColor: style.border }}>{style.icon}</span>
            {type.replace('_', ' ')}
          </span>
        ))}
      </div>
    </div>
  )
}
