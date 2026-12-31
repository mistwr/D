'use client'

import { useEffect, useState, useMemo, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase/client'
import { readJSON, loadWithState } from '@/lib/utils/request'
import { useAuth } from '@/hooks/use-auth'
import { Navbar } from '@/components/navbar'
import { Sidebar } from '@/components/sidebar'
import { DollarSign, TrendingUp, Users, Clock, Search, Filter, Calendar, Building2, Download, BarChart3, Target, Award, Zap, Wifi, Phone, PhoneOff, ShoppingBag, Bell } from 'lucide-react'
import Link from 'next/link'

interface Venda {
  id: string; client_name: string; client_email: string; client_nif: string; amount: number
  status: string; parceiro_name: string; user_id: string; created_at: string
  operator?: string; service_type?: string
}
interface Unidade { id: string; nome: string }
interface PeriodTotals { count: number; amount: number }
interface OperatorSummary {
  operator: string
  today: PeriodTotals
  week: PeriodTotals
  month: PeriodTotals
}

function getPeriodStarts(now: Date) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const week = new Date(today)
  week.setDate(week.getDate() - ((week.getDay() + 6) % 7))
  const month = new Date(now.getFullYear(), now.getMonth(), 1)
  const year = new Date(now.getFullYear(), 0, 1)
  return { now, today, week, month, year }
}

function formatEuro(value: number) {
  return `€${value.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

const ST: Record<string, { bg: string; color: string; label: string }> = {
  pendente:   { bg: '#fef3c7', color: '#92400e',  label: 'Pendente'   },
  em_revisao: { bg: '#dbeafe', color: '#1e40af',  label: 'Em Revisao' },
  ativa:      { bg: '#d1fae5', color: '#065f46',  label: 'Ativa'      },
  pago:       { bg: '#bbf7d0', color: '#065f46',  label: 'Pago'       },
  cancelado:  { bg: '#fee2e2', color: '#991b1b',  label: 'Cancelado'  },
  rejeitado:  { bg: '#fecaca', color: '#7f1d1d',  label: 'Rejeitado'  },
}

export default function AdminDashboardPage() {
  const { user, loading: authLoading, authFetch } = useAuth('admin')
  const [vendas, setVendas] = useState<Venda[]>([])
  const [unidades, setUnidades] = useState<Unidade[]>([])
  const [loadError,setLoadError]=useState('')
  const [loadVersion,setLoadVersion]=useState(0)
  const [dataLoading, setDataLoading] = useState(true)
  const [alertaCounts, setAlertaCounts] = useState<Record<string, number>>({})
  // Atualização em tempo real
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [clock, setClock] = useState(() => Date.now())
  const [novasIds, setNovasIds] = useState<Set<string>>(new Set())
  const knownIds = useRef<Set<string> | null>(null)

  // Filtros
  const [search, setSearch] = useState('')
  const [filterParceiro, setFilterParceiro] = useState('')
  const [filterStatus, setFilterStatus] = useState('')
  const [filterUnidade, setFilterUnidade] = useState('')
  const [filterTipo, setFilterTipo] = useState('')
  const [filterPeriodo, setFilterPeriodo] = useState('mes')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    if (!user) return
    let active=true
    setDataLoading(true);setLoadError('')
    void loadWithState(()=>authFetch('/api/vendas?summary=1').then(readJSON),{
      success:d=>{if(active){const list:Venda[]=d.vendas||[];knownIds.current=new Set(list.map(v=>v.id));setVendas(list);setLastUpdated(new Date())}},
      failure:message=>{if(active)setLoadError(message)},
      finished:()=>{if(active)setDataLoading(false)},
    })
    void authFetch('/api/unidades').then(readJSON).then(d=>{if(active)setUnidades(d)}).catch(()=>{})
    void authFetch('/api/alertas').then(readJSON).then(d=>{if(active)setAlertaCounts(d.counts||{})}).catch(()=>{})
    return ()=>{active=false}
  }, [user,authFetch,loadVersion])

  // Recarrega em silêncio (sem ecrã de carregamento) e marca as vendas novas
  const refreshSilently = useCallback(async () => {
    if (!user) return
    setRefreshing(true)
    try {
      const d = await authFetch('/api/vendas?summary=1').then(readJSON)
      const list: Venda[] = d.vendas || []
      const prev = knownIds.current
      if (prev) {
        const fresh = list.filter(v => !prev.has(v.id)).map(v => v.id)
        if (fresh.length) {
          setNovasIds(old => new Set([...old, ...fresh]))
          setTimeout(() => setNovasIds(old => { const n = new Set(old); fresh.forEach(id => n.delete(id)); return n }), 60000)
        }
      }
      knownIds.current = new Set(list.map(v => v.id))
      setVendas(list)
      setLastUpdated(new Date())
      void authFetch('/api/alertas').then(readJSON).then(a => setAlertaCounts(a.counts || {})).catch(() => {})
    } catch { /* tenta outra vez no próximo ciclo */ }
    finally { setRefreshing(false) }
  }, [user, authFetch])

  // Tempo real: aviso do Supabase quando entra/muda uma venda + verificação a cada 20 s + ao voltar à página
  useEffect(() => {
    if (!user) return
    let timer: ReturnType<typeof setTimeout> | null = null
    const soon = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { void refreshSilently() }, 800) }
    let channel: ReturnType<ReturnType<typeof createClient>['channel']> | null = null
    let supabase: ReturnType<typeof createClient> | null = null
    try {
      supabase = createClient()
      channel = supabase.channel('admin-dashboard-vendas').on('postgres_changes', { event: '*', schema: 'public', table: 'vendas' }, soon).subscribe()
    } catch { /* sem tempo real: fica a verificação periódica */ }
    const poll = setInterval(() => { if (document.visibilityState === 'visible') void refreshSilently() }, 20000)
    const onVisible = () => { if (document.visibilityState === 'visible') void refreshSilently() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      clearInterval(poll)
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
      if (supabase && channel) void supabase.removeChannel(channel)
    }
  }, [user, refreshSilently])

  // Relógio: mantém "hoje", "semana" e "mês" certos mesmo com a página aberta horas (e depois da meia-noite)
  useEffect(() => {
    const t = setInterval(() => setClock(Date.now()), 30000)
    return () => clearInterval(t)
  }, [])

  // Calcular o período usando a hora local e semanas de segunda-feira a domingo
  const periodoFilter = useMemo(() => {
    const { now, today, week, month, year } = getPeriodStarts(new Date(clock + 60000))
    
    return (date: string) => {
      const d = new Date(date)
      if (Number.isNaN(d.getTime())) return false
      switch (filterPeriodo) {
        case 'hoje': return d >= today && d <= now
        case 'semana': return d >= week && d <= now
        case 'mes': return d >= month && d <= now
        case 'ano': return d >= year && d <= now
        default: return true
      }
    }
  }, [filterPeriodo, clock])

  // Parceiros e operadoras únicos
  const parceirosUnicos = [...new Set(vendas.map(v => v.parceiro_name).filter(Boolean))].sort()
  const operadorasUnicas = [...new Set(vendas.map(v => v.operator).filter(Boolean))].sort()

  // Filtrar vendas
  const filtered = useMemo(() => vendas.filter(v => {
    const q = search.toLowerCase()
    const matchSearch = !q ||
      (v.client_name || '').toLowerCase().includes(q) ||
      (v.client_nif || '').toLowerCase().includes(q) ||
      (v.parceiro_name || '').toLowerCase().includes(q)
    const matchParceiro = !filterParceiro || v.parceiro_name === filterParceiro
    const matchStatus = !filterStatus || v.status === filterStatus
    const matchTipo = !filterTipo || v.service_type === filterTipo
    const matchPeriodo = periodoFilter(v.created_at)
    return matchSearch && matchParceiro && matchStatus && matchTipo && matchPeriodo
  }), [vendas, search, filterParceiro, filterStatus, filterTipo, periodoFilter])

  // Métricas avançadas
  const metrics = useMemo(() => {
    const total = filtered.reduce((s, v) => s + (v.amount || 0), 0)
    const pendentes = filtered.filter(v => v.status === 'pendente').length
    const pagos = filtered.filter(v => v.status === 'pago').length
    const parceiros = new Set(filtered.map(v => v.parceiro_name)).size
    const telecom = filtered.filter(v => v.service_type === 'telecom').reduce((s, v) => s + (v.amount || 0), 0)
    const energia = filtered.filter(v => v.service_type === 'energia').reduce((s, v) => s + (v.amount || 0), 0)
    const taxaConversao = filtered.length > 0 ? ((filtered.filter(v => ['ativa', 'pago'].includes(v.status)).length / filtered.length) * 100).toFixed(1) : '0'
    
    // Top parceiro
    const parceiroVendas: Record<string, number> = {}
    filtered.forEach(v => {
      if (v.parceiro_name) parceiroVendas[v.parceiro_name] = (parceiroVendas[v.parceiro_name] || 0) + (v.amount || 0)
    })
    const topParceiro = Object.entries(parceiroVendas).sort((a, b) => b[1] - a[1])[0]

    return { total, pendentes, pagos, parceiros, telecom, energia, taxaConversao, topParceiro }
  }, [filtered])

  // Resultados por operadora: hoje, semana atual (segunda a domingo) e mês atual
  const operatorResults = useMemo(() => {
    const { now, today, week, month } = getPeriodStarts(new Date(clock + 60000))
    const byOperator: Record<string, OperatorSummary> = {}
    const totals = {
      today: { count: 0, amount: 0 },
      week: { count: 0, amount: 0 },
      month: { count: 0, amount: 0 },
    }

    for (const venda of vendas) {
      const createdAt = new Date(venda.created_at)
      if (Number.isNaN(createdAt.getTime()) || createdAt > now) continue

      const operator = venda.operator?.trim() || 'Sem operadora'
      const summary = byOperator[operator] ??= {
        operator,
        today: { count: 0, amount: 0 },
        week: { count: 0, amount: 0 },
        month: { count: 0, amount: 0 },
      }
      const amount = Number(venda.amount) || 0
      const add = (period: PeriodTotals, total: PeriodTotals) => {
        period.count += 1
        period.amount += amount
        total.count += 1
        total.amount += amount
      }

      if (createdAt >= today) add(summary.today, totals.today)
      if (createdAt >= week) add(summary.week, totals.week)
      if (createdAt >= month) add(summary.month, totals.month)
    }

    const rows = Object.values(byOperator).sort((a, b) =>
      b.month.amount - a.month.amount ||
      b.month.count - a.month.count ||
      a.operator.localeCompare(b.operator, 'pt-PT')
    )
    return { rows, totals }
  }, [vendas, clock])

  // Dashboard diário: vendas de hoje por comercial e as últimas que entraram
  const hoje = useMemo(() => {
    const { today } = getPeriodStarts(new Date(clock))
    const list = vendas.filter(v => { const d = new Date(v.created_at); return !Number.isNaN(d.getTime()) && d >= today })
      .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    const porComercial: Record<string, { nome: string; count: number; amount: number; telecom: number; energia: number }> = {}
    for (const v of list) {
      const nome = v.parceiro_name || 'Desconhecido'
      const r = porComercial[nome] ??= { nome, count: 0, amount: 0, telecom: 0, energia: 0 }
      r.count += 1
      r.amount += Number(v.amount) || 0
      if (v.service_type === 'telecom') r.telecom += 1
      if (v.service_type === 'energia') r.energia += 1
    }
    const ranking = Object.values(porComercial).sort((a, b) => b.count - a.count || b.amount - a.amount)
    const amount = list.reduce((s, v) => s + (Number(v.amount) || 0), 0)
    return { list, ranking, amount }
  }, [vendas, clock])

  // Export CSV
  function exportCSV() {
    const headers = ['Cliente', 'NIF', 'Parceiro', 'Valor', 'Estado', 'Tipo', 'Data']
    const rows = filtered.map(v => [
      v.client_name, v.client_nif, v.parceiro_name, v.amount?.toFixed(2),
      ST[v.status]?.label || v.status, v.service_type || '', new Date(v.created_at).toLocaleDateString('pt-PT')
    ])
    const csv = [headers, ...rows].map(r => r.join(';')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `vendas_${new Date().toISOString().split('T')[0]}.csv`
    link.click()
  }

  if (authLoading || dataLoading) {
    return <div className="flex items-center justify-center min-h-screen" style={{ background: '#f8fafc' }}><div className="animate-spin rounded-full h-10 w-10 border-b-2" style={{ borderColor: '#0ea5e9' }} /></div>
  }

  if(loadError)return <div className="min-h-screen bg-slate-50"><Navbar user={user}/><Sidebar userRole={user?.role}/><main className="p-6 pt-24 md:ml-64"><p role="alert" className="mb-4 text-red-700">{loadError}</p><button className="rounded-lg bg-sky-600 px-4 py-2 text-white" onClick={()=>setLoadVersion(v=>v+1)}>Tentar novamente</button></main></div>

  if (!user) return <div>Erro de autenticacao</div>

  async function changeStatus(vendaId: string, newStatus: string) {
    await fetch('/api/vendas', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify({ id: vendaId, status: newStatus }) })
    setVendas(prev => prev.map(v => v.id === vendaId ? { ...v, status: newStatus } : v))
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar user={user} />
      <div className="flex">
        <Sidebar userRole="admin" isSuperAdmin={user?.is_superadmin} />
        <main className="flex-1 md:ml-64 pt-14 md:pt-16" style={{ minHeight: '100vh' }}>
          <div className="p-4 md:p-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
              <div>
                <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#1e293b' }}>Dashboard Enterprise</h1>
                <p style={{ color: '#64748b' }}>Visao completa do desempenho comercial</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowFilters(!showFilters)}
                  className="flex items-center gap-2 rounded-xl px-4 py-2.5 font-medium transition-all"
                  style={{ background: showFilters ? '#0ea5e9' : '#ffffff', color: showFilters ? '#ffffff' : '#64748b', border: '1px solid #e2e8f0' }}>
                  <Filter size={18} /> Filtros
                </button>
                <button onClick={exportCSV}
                  className="flex items-center gap-2 rounded-xl px-4 py-2.5 font-medium text-white shadow-lg"
                  style={{ background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}>
                  <Download size={18} /> Exportar
                </button>
              </div>
            </div>

            {/* Hoje ao vivo */}
            <section className="rounded-2xl p-4 md:p-5 mb-6 shadow-sm" style={{ background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)', border: '1px solid #1e293b' }}>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">Vendas de hoje</h2>
                  <p className="text-xs" style={{ color: '#94a3b8' }}>
                    {new Date(clock).toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })}
                  </p>
                </div>
                <button onClick={() => void refreshSilently()} className="flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium" style={{ background: 'rgba(34,197,94,0.15)', color: '#4ade80' }} title="Atualizar agora">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-75" style={{ background: '#22c55e' }} />
                    <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: '#22c55e' }} />
                  </span>
                  {refreshing ? 'A atualizar…' : `Ao vivo · ${lastUpdated ? lastUpdated.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}`}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <p className="text-2xl md:text-3xl font-bold text-white">{hoje.list.length}</p>
                  <p className="text-xs" style={{ color: '#94a3b8' }}>vendas</p>
                </div>
                <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <p className="text-2xl md:text-3xl font-bold text-white">{hoje.ranking.length}</p>
                  <p className="text-xs" style={{ color: '#94a3b8' }}>comerciais a vender</p>
                </div>
                <div className="rounded-xl p-3" style={{ background: 'rgba(255,255,255,0.06)' }}>
                  <p className="text-lg md:text-2xl font-bold text-white truncate">{formatEuro(hoje.amount)}</p>
                  <p className="text-xs" style={{ color: '#94a3b8' }}>valor</p>
                </div>
              </div>
              {hoje.list.length === 0 ? (
                <p className="py-4 text-center text-sm" style={{ color: '#94a3b8' }}>Ainda não entrou nenhuma venda hoje. Aparecem aqui sozinhas assim que forem registadas.</p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#94a3b8' }}>Ranking do dia</p>
                    <ol className="space-y-1.5">
                      {hoje.ranking.slice(0, 10).map((r, i) => (
                        <li key={r.nome} className="flex items-center gap-3 rounded-lg px-3 py-2" style={{ background: 'rgba(255,255,255,0.05)' }}>
                          <span className="w-5 text-center text-sm font-bold" style={{ color: i === 0 ? '#facc15' : i === 1 ? '#cbd5e1' : i === 2 ? '#f59e0b' : '#64748b' }}>{i + 1}</span>
                          <span className="flex-1 truncate text-sm text-white">{r.nome}</span>
                          <span className="text-xs" style={{ color: '#94a3b8' }}>
                            {r.telecom > 0 && `${r.telecom} tel`}{r.telecom > 0 && r.energia > 0 && ' · '}{r.energia > 0 && `${r.energia} ener`}
                          </span>
                          <span className="text-sm font-bold text-white">{r.count}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: '#94a3b8' }}>Últimas a entrar</p>
                    <ul className="space-y-1.5">
                      {hoje.list.slice(0, 8).map(v => (
                        <li key={v.id} className="flex items-center gap-3 rounded-lg px-3 py-2 transition-colors"
                          style={{ background: novasIds.has(v.id) ? 'rgba(34,197,94,0.18)' : 'rgba(255,255,255,0.05)' }}>
                          <span className="text-xs tabular-nums" style={{ color: '#94a3b8' }}>
                            {new Date(v.created_at).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="flex-1 min-w-0">
                            <span className="block truncate text-sm text-white">{v.parceiro_name || 'Desconhecido'}</span>
                            <span className="block truncate text-xs" style={{ color: '#94a3b8' }}>{[v.operator, v.service_type].filter(Boolean).join(' · ') || '—'}</span>
                          </span>
                          {novasIds.has(v.id) && <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: '#22c55e', color: '#052e16' }}>NOVA</span>}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </section>

            {/* Período */}
            <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
              {[
                { key: 'hoje', label: 'Hoje' },
                { key: 'semana', label: 'Esta Semana' },
                { key: 'mes', label: 'Este Mes' },
                { key: 'ano', label: 'Este Ano' },
                { key: 'todos', label: 'Todos' },
              ].map(p => (
                <button key={p.key} onClick={() => setFilterPeriodo(p.key)}
                  className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium whitespace-nowrap transition-all"
                  style={{ 
                    background: filterPeriodo === p.key ? 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)' : '#ffffff',
                    color: filterPeriodo === p.key ? '#ffffff' : '#64748b',
                    border: '1px solid #e2e8f0'
                  }}>
                  <Calendar size={14} /> {p.label}
                </button>
              ))}
            </div>

            {/* Métricas Principais */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {[
                { label: 'Volume Total', value: `€${metrics.total.toFixed(2)}`, icon: DollarSign, color: '#0ea5e9', bg: '#e0f2fe' },
                { label: 'Vendas', value: filtered.length, icon: BarChart3, color: '#8b5cf6', bg: '#ede9fe' },
                { label: 'Taxa Conversao', value: `${metrics.taxaConversao}%`, icon: Target, color: '#22c55e', bg: '#dcfce7' },
                { label: 'Parceiros Ativos', value: metrics.parceiros, icon: Users, color: '#f97316', bg: '#ffedd5' },
              ].map(m => (
                <div key={m.label} className="rounded-2xl p-5 shadow-sm transition-all hover:shadow-md" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: m.bg }}>
                      <m.icon size={22} style={{ color: m.color }} />
                    </div>
                  </div>
                  <p className="text-2xl font-bold" style={{ color: '#1e293b' }}>{m.value}</p>
                  <p className="text-sm mt-1" style={{ color: '#64748b' }}>{m.label}</p>
                </div>
              ))}
            </div>

            {/* Métricas Secundárias */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="rounded-xl p-4" style={{ background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)' }}>
                <p className="text-sm text-white/80">Telecom</p>
                <p className="text-xl font-bold text-white">€{metrics.telecom.toFixed(2)}</p>
              </div>
              <div className="rounded-xl p-4" style={{ background: 'linear-gradient(135deg, #f97316 0%, #ea580c 100%)' }}>
                <p className="text-sm text-white/80">Energia</p>
                <p className="text-xl font-bold text-white">€{metrics.energia.toFixed(2)}</p>
              </div>
              <div className="rounded-xl p-4" style={{ background: 'linear-gradient(135deg, #eab308 0%, #ca8a04 100%)' }}>
                <p className="text-sm text-white/80">Pendentes</p>
                <p className="text-xl font-bold text-white">{metrics.pendentes}</p>
              </div>
              {metrics.topParceiro && (
                <div className="rounded-xl p-4" style={{ background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)' }}>
                  <div className="flex items-center gap-2 mb-1">
                    <Award size={16} className="text-white/80" />
                    <p className="text-sm text-white/80">Top Parceiro</p>
                  </div>
                  <p className="font-bold text-white truncate">{metrics.topParceiro[0]}</p>
                  <p className="text-sm text-white/80">€{metrics.topParceiro[1].toFixed(2)}</p>
                </div>
              )}
            </div>

            {/* Resultados por operadora */}
            <section className="rounded-2xl p-4 md:p-5 mb-6 shadow-sm" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-lg font-semibold" style={{ color: '#1e293b' }}>Resultados por operadora</h2>
                  <p className="text-sm" style={{ color: '#64748b' }}>Vendas registadas pela data de criação, em todos os estados.</p>
                </div>
                <span className="text-xs font-medium rounded-full px-3 py-1" style={{ background: '#f1f5f9', color: '#475569' }}>
                  {operatorResults.rows.length} {operatorResults.rows.length === 1 ? 'operadora' : 'operadoras'}
                </span>
              </div>

              {operatorResults.rows.length === 0 ? (
                <p className="py-8 text-center text-sm" style={{ color: '#94a3b8' }}>Ainda não há vendas para apresentar.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[620px] text-sm">
                    <thead style={{ background: '#f8fafc' }}>
                      <tr>
                        {['Operadora', 'Hoje', 'Esta semana', 'Este mês'].map(label => (
                          <th key={label} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>{label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {operatorResults.rows.map(row => {
                        const periods: Array<{ key: string; value: PeriodTotals }> = [
                          { key: 'today', value: row.today },
                          { key: 'week', value: row.week },
                          { key: 'month', value: row.month },
                        ]
                        return (
                          <tr key={row.operator} style={{ borderTop: '1px solid #f1f5f9' }}>
                            <td className="px-4 py-3 font-semibold" style={{ color: '#1e293b' }}>{row.operator}</td>
                            {periods.map(({ key, value }) => (
                              <td key={key} className="px-4 py-3">
                                <span className="font-semibold" style={{ color: '#1e293b' }}>{value.count} {value.count === 1 ? 'venda' : 'vendas'}</span>
                                <span className="block text-xs mt-1" style={{ color: '#64748b' }}>{formatEuro(value.amount)}</span>
                              </td>
                            ))}
                          </tr>
                        )
                      })}
                      <tr style={{ borderTop: '2px solid #e2e8f0', background: '#f8fafc' }}>
                        <td className="px-4 py-3 font-bold" style={{ color: '#1e293b' }}>Total</td>
                        {[
                          { key: 'today', value: operatorResults.totals.today },
                          { key: 'week', value: operatorResults.totals.week },
                          { key: 'month', value: operatorResults.totals.month },
                        ].map(({ key, value }) => (
                          <td key={key} className="px-4 py-3">
                            <span className="font-bold" style={{ color: '#1e293b' }}>{value.count} {value.count === 1 ? 'venda' : 'vendas'}</span>
                            <span className="block text-xs mt-1 font-semibold" style={{ color: '#0284c7' }}>{formatEuro(value.amount)}</span>
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Alertas de Acao */}
            <div className="mb-6">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Bell size={16} style={{ color: '#f97316' }} />
                  <h2 className="text-sm font-semibold" style={{ color: '#1e293b' }}>Alertas de Acao</h2>
                </div>
                <Link href="/admin/alertas" className="text-xs font-medium hover:underline" style={{ color: '#0ea5e9' }}>
                  Ver tudo
                </Link>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { key: 'energia',               label: 'Energia Contactar', icon: Zap,           color: '#f97316', bg: '#fff7ed' },
                  { key: 'telecom',               label: 'Telecom Contactar', icon: Wifi,          color: '#0ea5e9', bg: '#e0f2fe' },
                  { key: 'pendente_chamada',       label: 'Pend. Chamada',     icon: Phone,         color: '#0e7490', bg: '#cffafe' },
                  { key: 'pendente_ativacao_sms',  label: 'Pend. Ativ. SMS',   icon: ShoppingBag,   color: '#6d28d9', bg: '#ede9fe' },
                  { key: 'cliente_nao_atende',     label: 'Nao Atende',        icon: PhoneOff,      color: '#b45309', bg: '#fef3c7' },
                  { key: 'novas_hoje',             label: 'Novas Hoje',        icon: ShoppingBag,   color: '#16a34a', bg: '#dcfce7' },
                ].map(({ key, label, icon: Icon, color, bg }) => {
                  const count = alertaCounts[key] ?? 0
                  return (
                    <Link key={key} href="/admin/alertas"
                      className="rounded-xl p-4 transition-all hover:shadow-md block"
                      style={{ background: '#fff', border: count > 0 ? `2px solid ${color}` : '1px solid #e2e8f0' }}>
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg mb-2" style={{ background: bg }}>
                        <Icon size={15} style={{ color }} />
                      </div>
                      <p className="text-xl font-bold" style={{ color: count > 0 ? color : '#1e293b' }}>{count}</p>
                      <p className="text-xs mt-0.5 leading-tight" style={{ color: '#64748b' }}>{label}</p>
                    </Link>
                  )
                })}
              </div>
            </div>

            {/* Filtros Expandidos */}
            {showFilters && (
              <div className="rounded-xl p-4 mb-5 flex flex-wrap gap-3" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
                <div className="relative flex-1 min-w-48">
                  <Search size={16} className="absolute left-3 top-3" style={{ color: '#9ca3af' }} />
                  <input value={search} onChange={e => setSearch(e.target.value)}
                    placeholder="Pesquisar cliente, NIF ou parceiro..."
                    className="w-full pl-9 pr-4 py-2.5 rounded-lg text-sm outline-none"
                    style={{ border: '1px solid #e2e8f0', color: '#1e293b' }} />
                </div>
                <select value={filterParceiro} onChange={e => setFilterParceiro(e.target.value)}
                  className="rounded-lg px-3 py-2.5 text-sm outline-none"
                  style={{ border: '1px solid #e2e8f0', color: '#1e293b', background: '#fff' }}>
                  <option value="">Todos os parceiros</option>
                  {parceirosUnicos.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
                  className="rounded-lg px-3 py-2.5 text-sm outline-none"
                  style={{ border: '1px solid #e2e8f0', color: '#1e293b', background: '#fff' }}>
                  <option value="">Todos os estados</option>
                  {Object.entries(ST).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                </select>
                <select value={filterTipo} onChange={e => setFilterTipo(e.target.value)}
                  className="rounded-lg px-3 py-2.5 text-sm outline-none"
                  style={{ border: '1px solid #e2e8f0', color: '#1e293b', background: '#fff' }}>
                  <option value="">Todos os tipos</option>
                  <option value="telecom">Telecom</option>
                  <option value="energia">Energia</option>
                </select>
                {unidades.length > 0 && (
                  <select value={filterUnidade} onChange={e => setFilterUnidade(e.target.value)}
                    className="rounded-lg px-3 py-2.5 text-sm outline-none"
                    style={{ border: '1px solid #e2e8f0', color: '#1e293b', background: '#fff' }}>
                    <option value="">Todas as unidades</option>
                    {unidades.map(u => <option key={u.id} value={u.id}>{u.nome}</option>)}
                  </select>
                )}
                {(search || filterParceiro || filterStatus || filterTipo || filterUnidade) && (
                  <button onClick={() => { setSearch(''); setFilterParceiro(''); setFilterStatus(''); setFilterTipo(''); setFilterUnidade('') }}
                    className="rounded-lg px-3 py-2.5 text-sm font-medium"
                    style={{ background: '#fee2e2', color: '#991b1b' }}>Limpar</button>
                )}
              </div>
            )}

            {/* Tabela */}
            <div className="rounded-2xl shadow-sm" style={{ background: '#ffffff', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
              <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: '1px solid #e2e8f0' }}>
                <p className="text-sm font-medium" style={{ color: '#64748b' }}>{filtered.length} venda{filtered.length !== 1 ? 's' : ''}</p>
                <p className="text-sm font-semibold" style={{ color: '#0ea5e9' }}>
                  Total: €{filtered.reduce((s, v) => s + (v.amount || 0), 0).toFixed(2)}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead style={{ background: '#f8fafc' }}>
                    <tr>
                      {['Cliente', 'Parceiro', 'Valor', 'Tipo', 'Estado', 'Data'].map(h => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-12 text-center" style={{ color: '#94a3b8' }}>Nenhuma venda encontrada</td></tr>
                    ) : (
                      filtered.slice(0, 50).map(v => (
                        <tr key={v.id} className="transition-colors hover:bg-slate-50" style={{ borderTop: '1px solid #f1f5f9' }}>
                          <td className="px-4 py-3">
                            <p className="font-semibold" style={{ color: '#1e293b' }}>{v.client_name}</p>
                            {v.client_nif && <p className="text-xs font-mono" style={{ color: '#64748b' }}>NIF: {v.client_nif}</p>}
                          </td>
                          <td className="px-4 py-3" style={{ color: '#64748b' }}>{v.parceiro_name}</td>
                          <td className="px-4 py-3 font-bold" style={{ color: '#0ea5e9' }}>€{(v.amount || 0).toFixed(2)}</td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-1 rounded-full text-xs font-medium"
                              style={{ background: v.service_type === 'telecom' ? '#e0f2fe' : '#ffedd5', color: v.service_type === 'telecom' ? '#0369a1' : '#c2410c' }}>
                              {v.service_type === 'telecom' ? 'Telecom' : v.service_type === 'energia' ? 'Energia' : '-'}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <select onChange={e => changeStatus(v.id, e.target.value)} value={v.status}
                              className="px-2 py-1 rounded text-xs font-medium border-0"
                              style={{ background: ST[v.status]?.bg || '#f3f4f6', color: ST[v.status]?.color || '#6b7280' }}>
                              {Object.entries(ST).map(([k, s]) => <option key={k} value={k}>{s.label}</option>)}
                            </select>
                          </td>
                          <td className="px-4 py-3" style={{ color: '#64748b' }}>{new Date(v.created_at).toLocaleDateString('pt-PT')}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              {filtered.length > 50 && (
                <div className="px-5 py-3 text-center text-sm" style={{ borderTop: '1px solid #e2e8f0', color: '#64748b' }}>
                  A mostrar 50 de {filtered.length} vendas. Use os filtros para refinar.
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
