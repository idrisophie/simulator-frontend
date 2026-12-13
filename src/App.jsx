import { useEffect, useMemo, useState } from 'react'
import { Client } from '@stomp/stompjs'
import ReactMarkdown from 'react-markdown'
import {
  Activity, AlertTriangle, Cpu, Database, Download, Gauge, HardDrive,
  LogOut, Network, Search, Server, ShieldCheck, Sparkles, User, Wifi, X
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'

const API = import.meta.env.VITE_API_BASE_URL || ''

function timestampValue(value) {
  if (!value) return null
  if (value.seconds) return new Date(value.seconds * 1000)
  if (typeof value === 'string') return new Date(value)
  return null
}

function formatTime(value) {
  const date = timestampValue(value)
  return date && !Number.isNaN(date.getTime())
    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : '--'
}

function statusStyle(status) {
  if (!status || status === 'NORMAL') return { label: 'Healthy', color: 'green' }
  if (['RECOVERING', 'HIGH_LOAD', 'NETWORK_CONGESTION'].includes(status)) {
    return { label: status.replaceAll('_', ' '), color: 'amber' }
  }
  return { label: status.replaceAll('_', ' '), color: 'red' }
}

async function api(path, token, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
  })
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return response.json()
}

function Login({ onLogin }) {
  const [username, setUsername] = useState('MQL')
  const [password, setPassword] = useState('fsdm123')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`${API}/auth`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })
      const body = await response.json()
      if (!response.ok || !body.status) throw new Error(body.message || 'Authentication failed')
      onLogin(body.data, username)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="brand-lockup"><div className="brand-mark"><Activity size={24} /></div><strong>INFRAOPS</strong></div>
        <h1>Infrastructure<br />monitoring.</h1>
        <div className="login-signal"><span /><span /><span /></div>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div className="login-heading">
            <div className="login-icon"><ShieldCheck size={22} /></div>
            <div><p>SECURE ACCESS</p><h2>Sign in to monitor</h2></div>
          </div>
          {error && <div className="login-error">{error}</div>}
          <label>Username
            <div className="input-wrap"><User size={17} /><input value={username} onChange={e => setUsername(e.target.value)} autoComplete="username" /></div>
          </label>
          <label>Password
            <div className="input-wrap"><ShieldCheck size={17} /><input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></div>
          </label>
          <button className="login-button" type="submit" disabled={loading}>{loading ? 'Authenticating...' : 'Access dashboard'}</button>
        </form>
      </section>
    </main>
  )
}

function DeviceIcon({ type }) {
  if (type === 'DATABASE') return <Database size={22} />
  if (type === 'NETWORK') return <Network size={22} />
  if (type === 'STORAGE') return <HardDrive size={22} />
  return <Server size={22} />
}

function DeviceCard({ device, telemetry, onSelect }) {
  const status = statusStyle(device.status)
  return (
    <button className={`device-card ${status.color}`} onClick={() => onSelect(device)}>
      <div className="device-card-top">
        <div className="device-icon"><DeviceIcon type={device.type} /></div>
        <div className={`status-dot ${status.color}`}><span />{status.label}</div>
      </div>
      <div className="device-name"><h3>{device.name || device.id}</h3><p>{device.id}</p></div>
      <div className="device-metrics">
        <div><Cpu size={15} /><span>CPU</span><strong>{telemetry?.cpuUsage?.toFixed(1) ?? '--'}%</strong></div>
        <div><Gauge size={15} /><span>RAM</span><strong>{telemetry?.ramUsage?.toFixed(1) ?? '--'}%</strong></div>
        <div><Wifi size={15} /><span>NET</span><strong>{telemetry?.networkInMbps?.toFixed(0) ?? '--'} Mbps</strong></div>
      </div>
    </button>
  )
}

function MetricTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map(item => (
        <div key={item.dataKey}><span style={{ background: item.color }} />{item.name}: {item.value}{item.dataKey === 'Network' ? ' Mbps' : '%'}</div>
      ))}
    </div>
  )
}

function DetailPanel({ device, records, onClose, onAnalyze, report, analyzing }) {
  const status = statusStyle(device.status)
  const latest = records[0]
  const chartData = [...records].reverse().map(record => ({
    time: formatTime(record.timestamp),
    CPU: Number((record.cpuUsage || 0).toFixed?.(1) || 0),
    RAM: Number((record.ramUsage || 0).toFixed?.(1) || 0),
    Network: Number(((record.networkInMbps || 0) + (record.networkOutMbps || 0)).toFixed(1)),
  }))

  function downloadReport() {
    const url = URL.createObjectURL(new Blob([report], { type: 'text/markdown;charset=utf-8' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${device.id}-gemini-analysis.md`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="overlay" onMouseDown={onClose}>
      <aside className="detail-panel" onMouseDown={event => event.stopPropagation()}>
        <div className="detail-header">
          <div><p>DEVICE DETAILS</p><h2>{device.name || device.id}</h2></div>
          <button className="icon-button" onClick={onClose}><X size={18} /></button>
        </div>
        <div className={`detail-status ${status.color}`}><span /><strong>{status.label}</strong><small>{device.id}</small></div>
        <div className="detail-kpis">
          <div><Cpu size={16} /><span>CPU</span><strong>{latest?.cpuUsage?.toFixed(1) ?? '--'}%</strong></div>
          <div><Gauge size={16} /><span>RAM</span><strong>{latest?.ramUsage?.toFixed(1) ?? '--'}%</strong></div>
          <div><HardDrive size={16} /><span>Disk</span><strong>{latest?.diskUsage?.toFixed(1) ?? '--'}%</strong></div>
          <div><Activity size={16} /><span>Latency</span><strong>{latest?.responseTimeMs != null ? `${latest.responseTimeMs.toFixed(0)} ms` : 'Offline'}</strong></div>
        </div>
        <div className="detail-chart-card">
          <div className="chart-title"><div><p>PERFORMANCE</p><h3>Last 10 measurements</h3></div></div>
          <div className="detail-chart"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 8, bottom: 0, left: -18 }}>
              <CartesianGrid stroke="#20242b" vertical={false} /><XAxis dataKey="time" stroke="#687080" tick={{ fontSize: 10 }} /><YAxis stroke="#687080" tick={{ fontSize: 10 }} domain={[0, 100]} /><Tooltip content={<MetricTooltip />} />
              <Line type="monotone" dataKey="CPU" stroke="#f0b323" strokeWidth={2} dot={false} /><Line type="monotone" dataKey="RAM" stroke="#9b8cff" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer></div>
        </div>
        <div className="detail-chart-card">
          <div className="chart-title"><div><p>NETWORK</p><h3>Total traffic</h3></div></div>
          <div className="detail-chart"><ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 8, bottom: 0, left: -18 }}>
              <defs><linearGradient id="networkFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#55d6be" stopOpacity={0.35}/><stop offset="100%" stopColor="#55d6be" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid stroke="#20242b" vertical={false} /><XAxis dataKey="time" stroke="#687080" tick={{ fontSize: 10 }} /><YAxis stroke="#687080" tick={{ fontSize: 10 }} /><Tooltip content={<MetricTooltip />} />
              <Area type="monotone" dataKey="Network" name="Traffic" stroke="#55d6be" fill="url(#networkFill)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer></div>
        </div>
        <button className="analyze-button" onClick={onAnalyze} disabled={analyzing}><Sparkles size={17} />{analyzing ? 'Analyzing telemetry...' : 'Analyze with Gemini'}</button>
        {report && <div className="report-card"><div className="report-header"><strong>Gemini report</strong><button onClick={downloadReport}><Download size={15} /> Download .md</button></div><div className="markdown"><ReactMarkdown>{report}</ReactMarkdown></div></div>}
      </aside>
    </div>
  )
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('infra_token'))
  const [username, setUsername] = useState(() => localStorage.getItem('infra_user') || '')
  const [devices, setDevices] = useState([])
  const [telemetry, setTelemetry] = useState([])
  const [selected, setSelected] = useState(null)
  const [records, setRecords] = useState([])
  const [report, setReport] = useState('')
  const [analyzing, setAnalyzing] = useState(false)
  const [search, setSearch] = useState('')
  const [connection, setConnection] = useState('connecting')

  useEffect(() => {
    if (!token) return
    let active = true
    async function load() {
      const cachedDevices = localStorage.getItem('infra_devices_cache')
      const cachedTelemetry = localStorage.getItem('infra_telemetry_cache')
      if (cachedDevices && cachedTelemetry) {
        try {
          setDevices(JSON.parse(cachedDevices))
          setTelemetry(JSON.parse(cachedTelemetry))
        } catch {}
      }
      try {
        const [deviceData, telemetryData] = await Promise.all([
          api('/api/infrastructure/devices', token),
          api('/api/infrastructure/telemetry', token),
        ])
        if (active) {
          setDevices(deviceData)
          setTelemetry(telemetryData)
          localStorage.setItem('infra_devices_cache', JSON.stringify(deviceData))
          localStorage.setItem('infra_telemetry_cache', JSON.stringify(telemetryData))
        }
      } catch (error) {
        if (error.message.includes('401')) logout()
      }
    }
    load()
    const interval = setInterval(load, 60000)
    return () => { active = false; clearInterval(interval) }
  }, [token])

  useEffect(() => {
    if (!token) return
    const stomp = new Client({
      brokerURL: `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws`,
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 3000,
      onConnect: () => {
        setConnection('connected')
        stomp.subscribe('/topic/devices', message => setDevices(JSON.parse(message.body)))
      },
      onDisconnect: () => setConnection('offline'),
      onStompError: () => setConnection('offline'),
    })
    stomp.activate()
    return () => stomp.deactivate()
  }, [token])

  function logout() {
    localStorage.removeItem('infra_token')
    localStorage.removeItem('infra_user')
    setToken(null)
  }

  function login(nextToken, nextUsername) {
    localStorage.setItem('infra_token', nextToken)
    localStorage.setItem('infra_user', nextUsername)
    setUsername(nextUsername)
    setToken(nextToken)
  }

  async function selectDevice(device) {
    setSelected(device)
    setReport('')
    const cachedRecords = localStorage.getItem(`infra_records_${device.id}`)
    const cachedReport = localStorage.getItem(`infra_report_${device.id}`)
    if (cachedRecords) {
      try { setRecords(JSON.parse(cachedRecords)) } catch {}
    }
    if (cachedReport) setReport(cachedReport)
    try {
      const recordsData = await api(`/api/infrastructure/telemetry/device/${device.id}`, token)
      setRecords(recordsData)
      localStorage.setItem(`infra_records_${device.id}`, JSON.stringify(recordsData))
    }
    catch { setRecords([]) }
  }

  async function analyzeDevice() {
    if (!selected) return
    setAnalyzing(true)
    const cachedReport = localStorage.getItem(`infra_report_${selected.id}`)
    if (cachedReport) {
      setReport(cachedReport)
    }
    try {
      const response = await fetch(`${API}/api/infrastructure/devices/${selected.id}/analyze`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await response.json()
      const reportText = data.report || `## Analysis unavailable\n\nRequest failed (${response.status})`
      setReport(reportText)
      localStorage.setItem(`infra_report_${selected.id}`, reportText)
    } catch (error) {
      setReport(`## Analysis unavailable\n\n${error.message}`)
    } finally { setAnalyzing(false) }
  }

  const latestByDevice = useMemo(() => {
    const map = new Map()
    telemetry.forEach(item => { if (!map.has(item.deviceId)) map.set(item.deviceId, item) })
    return map
  }, [telemetry])

  const filteredDevices = devices.filter(device => `${device.id} ${device.name || ''} ${device.type || ''}`.toLowerCase().includes(search.toLowerCase()))
  const overall = devices.reduce((acc, device) => {
    const style = statusStyle(device.status)
    acc[style.color] = (acc[style.color] || 0) + 1
    return acc
  }, { green: 0, amber: 0, red: 0 })

  const chartData = useMemo(() => {
    const map = new Map()
    telemetry.forEach(item => {
      const key = timestampValue(item.timestamp)?.getTime()
      if (!key) return
      if (!map.has(key)) map.set(key, { time: formatTime(item.timestamp), CPU: 0, RAM: 0, Network: 0 })
      const row = map.get(key)
      row.CPU += item.cpuUsage || 0
      row.RAM += item.ramUsage || 0
      row.Network += (item.networkInMbps || 0) + (item.networkOutMbps || 0)
    })
    return [...map.entries()].sort((a, b) => a[0] - b[0]).slice(-20).map(([, row]) => row)
  }, [telemetry])

  if (!token) return <Login onLogin={login} />

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><Activity size={19} /></div><strong>INFRAOPS</strong></div>
        <nav><button className="nav-item active"><Activity size={18} /><span>Overview</span></button><button className="nav-item"><Server size={18} /><span>Devices</span><small>{devices.length}</small></button><button className="nav-item"><AlertTriangle size={18} /><span>Incidents</span></button></nav>
        <div className="sidebar-user"><div className="avatar">{username.slice(0, 1).toUpperCase()}</div><div><strong>{username}</strong><span>Administrator</span></div><button onClick={logout}><LogOut size={16} /></button></div>
      </aside>
      <section className="workspace">
        <header className="topbar"><div><p>OPERATIONS CENTER</p><h1>Infrastructure overview</h1></div><div className="topbar-actions"><div className={`live-state ${connection}`}><span />{connection === 'connected' ? 'Live' : 'Reconnecting'}</div><div className="search"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search devices" /></div></div></header>
        <div className="content">
          <section className="summary-grid">
            <div className="summary-card"><div className="summary-icon green"><Server size={19} /></div><div><span>HEALTHY</span><strong>{overall.green}</strong></div></div>
            <div className="summary-card"><div className="summary-icon amber"><AlertTriangle size={19} /></div><div><span>WARNING</span><strong>{overall.amber}</strong></div></div>
            <div className="summary-card"><div className="summary-icon red"><Activity size={19} /></div><div><span>CRITICAL</span><strong>{overall.red}</strong></div></div>
            <div className="summary-card"><div className="summary-icon blue"><Database size={19} /></div><div><span>DEVICES</span><strong>{devices.length}</strong></div></div>
          </section>
          <section className="charts-grid">
            <div className="chart-card"><div className="chart-title"><div><p>RESOURCE UTILIZATION</p><h3>CPU & RAM</h3></div><span className="chart-legend"><i className="cpu" />CPU<i className="ram" />RAM</span></div><div className="main-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={chartData} margin={{ top: 12, right: 12, bottom: 0, left: -18 }}><CartesianGrid stroke="#20242b" vertical={false} /><XAxis dataKey="time" stroke="#687080" tick={{ fontSize: 10 }} /><YAxis stroke="#687080" tick={{ fontSize: 10 }} domain={[0, 100]} /><Tooltip content={<MetricTooltip />} /><Line type="monotone" dataKey="CPU" stroke="#f0b323" strokeWidth={2} dot={false} /><Line type="monotone" dataKey="RAM" stroke="#9b8cff" strokeWidth={2} dot={false} /></LineChart></ResponsiveContainer></div></div>
            <div className="chart-card"><div className="chart-title"><div><p>NETWORK ACTIVITY</p><h3>Total traffic</h3></div><span className="chart-unit">MBPS</span></div><div className="main-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 12, right: 12, bottom: 0, left: -18 }}><defs><linearGradient id="mainNetwork" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#55d6be" stopOpacity={0.32}/><stop offset="100%" stopColor="#55d6be" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#20242b" vertical={false} /><XAxis dataKey="time" stroke="#687080" tick={{ fontSize: 10 }} /><YAxis stroke="#687080" tick={{ fontSize: 10 }} /><Tooltip content={<MetricTooltip />} /><Area type="monotone" dataKey="Network" name="Traffic" stroke="#55d6be" fill="url(#mainNetwork)" strokeWidth={2} /></AreaChart></ResponsiveContainer></div></div>
          </section>
          <section className="devices-section"><div className="section-title"><div><p>INFRASTRUCTURE</p><h2>Devices</h2></div><span>{filteredDevices.length} assets</span></div><div className="devices-grid">{filteredDevices.map(device => <DeviceCard key={device.id} device={device} telemetry={latestByDevice.get(device.id)} onSelect={selectDevice} />)}</div></section>
        </div>
      </section>
      {selected && <DetailPanel device={selected} records={records} onClose={() => setSelected(null)} onAnalyze={analyzeDevice} report={report} analyzing={analyzing} />}
    </main>
  )
}
