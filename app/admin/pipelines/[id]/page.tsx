'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useAuth } from '@/hooks/use-auth'
import { Navbar } from '@/components/navbar'
import { Sidebar } from '@/components/sidebar'
import { ArrowLeft, Plus, Search, X, Save, Phone, Settings } from 'lucide-react'
import { mostrarValor, type Campo } from '@/lib/campos'

type Valor = string | number | boolean | null
interface Estado { id: string; nome: string; cor: string; ordem: number; is_final: boolean }
interface Pipeline { id: string; nome: string; cor: string; descricao: string | null; campos?: Campo[]; pipeline_estados: Estado[] }
interface Lead {
  id: string; nome: string; email: string | null; telefone: string | null; notas: string | null
  pipeline_id: string | null; estado_id: string | null; atribuido_a: string | null
  dados: Record<string, Valor> | null; created_at: string
}
interface Utilizador { id: string; full_name: string | null }
interface Ficha { id?: string; nome: string; telefone: string; email: string; notas: string; estado_id: string; atribuido_a: string; dados: Record<string, Valor> }

const SEM = '__sem__'
const inputStyle = { background: '#f8fafc', border: '1px solid #e2e8f0' }

export default function QuadroPipelinePage() {
  const { id } = useParams<{ id: string }>()
  const { user, loading: authLoading, authFetch } = useAuth('admin')
  const [pipeline, setPipeline] = useState<Pipeline | null>(null)
  const [leads, setLeads] = useState<Lead[]>([])
  const [users, setUsers] = useState<Utilizador[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [ficha, setFicha] = useState<Ficha | null>(null)
  const [erro, setErro] = useState('')
  const [aGuardar, setAGuardar] = useState(false)
  const [arrastar, setArrastar] = useState<string | null>(null)

  async function load() {
    try {
      const [p, l, u] = await Promise.all([
        authFetch('/api/pipelines').then(r => r.json()),
        authFetch(`/api/leads?pipeline_id=${id}`).then(r => r.json()),
        authFetch('/api/users').then(r => r.json()).catch(() => []),
      ])
      setPipeline((Array.isArray(p) ? p : []).find((x: Pipeline) => x.id === id) ?? null)
      setLeads(Array.isArray(l) ? l : l.leads || [])
      setUsers(Array.isArray(u) ? u : u.users || [])
    } catch { }
    setLoading(false)
  }

  useEffect(() => {
    if (!user) return
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, id])

  const estados = useMemo(() => [...(pipeline?.pipeline_estados ?? [])].sort((a, b) => a.ordem - b.ordem), [pipeline])
  const campos = useMemo(() => (Array.isArray(pipeline?.campos) ? pipeline!.campos! : []), [pipeline])
  const camposCartao = campos.filter(c => c.no_cartao).slice(0, 3)
  const nomeUser = (uid: string | null) => users.find(u => u.id === uid)?.full_name || ''

  const filtradas = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return leads
    return leads.filter(l => [l.nome, l.telefone, l.email, ...Object.values(l.dados ?? {}).map(String)].some(v => (v || '').toLowerCase().includes(q)))
  }, [leads, search])

  const colunas = useMemo(() => {
    const ids = new Set(estados.map(e => e.id))
    const cols = estados.map(e => ({ id: e.id, nome: e.nome, cor: e.cor, final: e.is_final, leads: filtradas.filter(l => l.estado_id === e.id) }))
    const sem = filtradas.filter(l => !l.estado_id || !ids.has(l.estado_id))
    if (sem.length) cols.unshift({ id: SEM, nome: 'Sem etapa', cor: '#94a3b8', final: false, leads: sem })
    return cols
  }, [estados, filtradas])

  async function moverLead(leadId: string, estadoId: string) {
    const novo = estadoId === SEM ? null : estadoId
    const antes = leads
    setLeads(prev => prev.map(l => (l.id === leadId ? { ...l, estado_id: novo } : l)))
    const res = await authFetch('/api/leads', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: leadId, estado_id: novo }) })
    if (!res.ok) setLeads(antes)
  }

  function abrirNova(estadoId?: string) {
    setErro('')
    setFicha({ nome: '', telefone: '', email: '', notas: '', estado_id: estadoId && estadoId !== SEM ? estadoId : estados[0]?.id ?? '', atribuido_a: '', dados: {} })
  }

  function abrir(l: Lead) {
    setErro('')
    setFicha({ id: l.id, nome: l.nome || '', telefone: l.telefone || '', email: l.email || '', notas: l.notas || '', estado_id: l.estado_id || '', atribuido_a: l.atribuido_a || '', dados: { ...(l.dados ?? {}) } })
  }

  async function guardar() {
    if (!ficha) return
    if (ficha.nome.trim().length < 2) { setErro('Escreve o nome do contacto.'); return }
    const falta = campos.find(c => c.obrigatorio && c.tipo !== 'sim_nao' && (ficha.dados[c.chave] === undefined || ficha.dados[c.chave] === null || ficha.dados[c.chave] === ''))
    if (falta) { setErro(`Preenche o campo "${falta.nome}".`); return }
    setAGuardar(true); setErro('')
    const dados: Record<string, Valor> = {}
    for (const [k, v] of Object.entries(ficha.dados)) if (v !== '' && v !== undefined) dados[k] = v
    const body = {
      ...(ficha.id ? { id: ficha.id } : {}),
      nome: ficha.nome.trim(), telefone: ficha.telefone.trim() || null, email: ficha.email.trim() || null, notas: ficha.notas.trim() || null,
      estado_id: ficha.estado_id || null, atribuido_a: ficha.atribuido_a || null, pipeline_id: id, dados,
      ...(ficha.id ? {} : { origem: 'manual' }),
    }
    const res = await authFetch('/api/leads', { method: ficha.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    setAGuardar(false)
    if (!res.ok) { const j = await res.json().catch(() => ({})); setErro(j.error || 'Não foi possível guardar.'); return }
    setFicha(null)
    void load()
  }

  if (authLoading || loading) {
    return <div className="flex items-center justify-center min-h-screen" style={{ background: '#f8fafc' }}><div className="animate-spin rounded-full h-10 w-10 border-b-2" style={{ borderColor: '#0ea5e9' }} /></div>
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar user={user} />
      <div className="flex">
        <Sidebar userRole="admin" isSuperAdmin={user?.is_superadmin} />
        <main className="flex-1 md:ml-64 pt-14 md:pt-16 min-w-0" style={{ minHeight: '100vh' }}>
          <div className="p-4 md:p-8">
            <Link href="/admin/pipelines" className="inline-flex items-center gap-1 text-sm mb-3" style={{ color: '#64748b' }}><ArrowLeft size={14} /> Campanhas</Link>
            {!pipeline ? (
              <p style={{ color: '#64748b' }}>Esta campanha não existe ou foi apagada.</p>
            ) : (
              <>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 rounded-full" style={{ background: pipeline.cor }} />
                    <div>
                      <h1 className="text-2xl font-bold" style={{ color: '#1e293b' }}>{pipeline.nome}</h1>
                      <p className="text-sm" style={{ color: '#64748b' }}>{leads.length} {leads.length === 1 ? 'lead' : 'leads'}{pipeline.descricao ? ` · ${pipeline.descricao}` : ''}</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative flex-1 md:w-64">
                      <Search size={15} className="absolute left-3 top-3" style={{ color: '#9ca3af' }} />
                      <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Pesquisar…" className="w-full pl-9 pr-3 py-2.5 rounded-xl text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0' }} />
                    </div>
                    <Link href="/admin/pipelines" className="flex items-center rounded-xl px-3" style={{ background: '#fff', border: '1px solid #e2e8f0' }} aria-label="Editar campanha"><Settings size={16} style={{ color: '#64748b' }} /></Link>
                    <button onClick={() => abrirNova()} className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white" style={{ background: pipeline.cor }}><Plus size={16} /> Nova</button>
                  </div>
                </div>

                {estados.length === 0 ? (
                  <p className="rounded-xl p-6 text-center text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0', color: '#64748b' }}>
                    Esta campanha ainda não tem etapas. <Link href="/admin/pipelines" className="font-semibold" style={{ color: '#0ea5e9' }}>Criar etapas</Link>
                  </p>
                ) : (
                  <div className="flex gap-3 overflow-x-auto pb-4 snap-x">
                    {colunas.map(col => (
                      <div key={col.id} className="w-72 shrink-0 snap-start rounded-2xl flex flex-col max-h-[calc(100vh-14rem)]"
                        style={{ background: arrastar ? '#eef2ff' : '#f1f5f9' }}
                        onDragOver={e => e.preventDefault()}
                        onDrop={() => { if (arrastar) void moverLead(arrastar, col.id); setArrastar(null) }}>
                        <div className="flex items-center justify-between px-3 py-2.5">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: col.cor }} />
                            <span className="text-sm font-semibold truncate" style={{ color: '#1e293b' }}>{col.nome}</span>
                            <span className="text-xs rounded-full px-2" style={{ background: '#fff', color: '#64748b' }}>{col.leads.length}</span>
                          </div>
                          {col.id !== SEM && <button onClick={() => abrirNova(col.id)} className="p-1 rounded hover:bg-white" aria-label={`Nova lead em ${col.nome}`}><Plus size={14} style={{ color: '#64748b' }} /></button>}
                        </div>
                        <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-2">
                          {col.leads.map(l => (
                            <div key={l.id} draggable onDragStart={() => setArrastar(l.id)} onDragEnd={() => setArrastar(null)}
                              className="rounded-xl p-3 shadow-sm cursor-pointer" style={{ background: '#fff', border: '1px solid #e2e8f0' }}
                              onClick={() => abrir(l)}>
                              <p className="text-sm font-semibold truncate" style={{ color: '#1e293b' }}>{l.nome || 'Sem nome'}</p>
                              {camposCartao.map(c => {
                                const v = mostrarValor(c, l.dados?.[c.chave])
                                return v ? <p key={c.chave} className="text-xs truncate mt-0.5" style={{ color: '#475569' }}><span style={{ color: '#94a3b8' }}>{c.nome}:</span> {v}</p> : null
                              })}
                              <div className="flex items-center justify-between gap-2 mt-2">
                                <span className="text-[11px] truncate" style={{ color: '#94a3b8' }}>{nomeUser(l.atribuido_a)}</span>
                                <div className="flex items-center gap-1" onClick={e => e.stopPropagation()}>
                                  {l.telefone && <a href={`tel:${l.telefone}`} className="p-1 rounded-lg" style={{ background: '#dcfce7' }} aria-label="Ligar"><Phone size={12} style={{ color: '#16a34a' }} /></a>}
                                  <select value={l.estado_id && estados.some(e => e.id === l.estado_id) ? l.estado_id : SEM} onChange={e => void moverLead(l.id, e.target.value)}
                                    className="max-w-[7.5rem] rounded-md px-1 py-0.5 text-[11px]" style={inputStyle} aria-label="Mudar etapa">
                                    {!estados.some(e => e.id === l.estado_id) && <option value={SEM}>Sem etapa</option>}
                                    {estados.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                                  </select>
                                </div>
                              </div>
                            </div>
                          ))}
                          {col.leads.length === 0 && <p className="text-xs text-center py-4" style={{ color: '#94a3b8' }}>Vazio</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </main>
      </div>

      {ficha && pipeline && (
        <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 md:p-4">
          <div className="w-full max-w-lg rounded-t-2xl md:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto" style={{ background: '#fff' }}>
            <div className="sticky top-0 flex items-center justify-between px-5 py-4" style={{ background: '#fff', borderBottom: '1px solid #f1f5f9' }}>
              <h3 className="text-lg font-bold" style={{ color: '#1e293b' }}>{ficha.id ? 'Ficha' : 'Nova lead'} · {pipeline.nome}</h3>
              <button onClick={() => setFicha(null)} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="Fechar"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-3">
              <Linha label="Nome *"><input value={ficha.nome} onChange={e => setFicha({ ...ficha, nome: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} /></Linha>
              <div className="grid grid-cols-2 gap-3">
                <Linha label="Telefone"><input type="tel" value={ficha.telefone} onChange={e => setFicha({ ...ficha, telefone: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} /></Linha>
                <Linha label="Email"><input type="email" value={ficha.email} onChange={e => setFicha({ ...ficha, email: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} /></Linha>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Linha label="Etapa">
                  <select value={ficha.estado_id} onChange={e => setFicha({ ...ficha, estado_id: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle}>
                    <option value="">Sem etapa</option>
                    {estados.map(e => <option key={e.id} value={e.id}>{e.nome}</option>)}
                  </select>
                </Linha>
                <Linha label="Comercial">
                  <select value={ficha.atribuido_a} onChange={e => setFicha({ ...ficha, atribuido_a: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle}>
                    <option value="">Ninguém</option>
                    {users.map(u => <option key={u.id} value={u.id}>{u.full_name || u.id.slice(0, 8)}</option>)}
                  </select>
                </Linha>
              </div>
              {campos.length > 0 && (
                <div className="rounded-xl p-3 grid gap-3 sm:grid-cols-2" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                  {campos.map(c => (
                    <div key={c.chave} className={c.tipo === 'texto_longo' ? 'sm:col-span-2' : ''}>
                      <Linha label={`${c.nome}${c.obrigatorio ? ' *' : ''}`}>
                        <CampoInput c={c} v={ficha.dados[c.chave]} set={v => setFicha({ ...ficha, dados: { ...ficha.dados, [c.chave]: v } })} />
                      </Linha>
                    </div>
                  ))}
                </div>
              )}
              <Linha label="Notas"><textarea rows={3} value={ficha.notas} onChange={e => setFicha({ ...ficha, notas: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} /></Linha>
            </div>
            <div className="sticky bottom-0 flex items-center justify-end gap-3 px-5 py-4" style={{ background: '#fff', borderTop: '1px solid #f1f5f9' }}>
              {erro && <p role="alert" className="mr-auto text-sm" style={{ color: '#dc2626' }}>{erro}</p>}
              <button onClick={() => setFicha(null)} className="px-4 py-2 rounded-lg text-sm font-medium" style={{ color: '#64748b' }}>Cancelar</button>
              <button onClick={guardar} disabled={aGuardar} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: pipeline.cor }}>
                <Save size={14} /> {aGuardar ? 'A guardar…' : 'Guardar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Linha({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="block text-xs font-medium mb-1" style={{ color: '#475569' }}>{label}</span>{children}</label>
}

function CampoInput({ c, v, set }: { c: Campo; v: Valor | undefined; set: (v: Valor) => void }) {
  const cls = 'w-full rounded-lg px-3 py-2.5 text-sm'
  switch (c.tipo) {
    case 'texto_longo': return <textarea rows={3} value={(v as string) ?? ''} onChange={e => set(e.target.value)} className={cls} style={inputStyle} />
    case 'numero':
    case 'valor': return <input type="number" inputMode="decimal" step={c.tipo === 'valor' ? '0.01' : 'any'} value={v === null || v === undefined ? '' : String(v)} onChange={e => set(e.target.value === '' ? null : Number(e.target.value))} placeholder={c.tipo === 'valor' ? '€' : undefined} className={cls} style={inputStyle} />
    case 'data': return <input type="date" value={(v as string) ?? ''} onChange={e => set(e.target.value || null)} className={cls} style={inputStyle} />
    case 'sim_nao': return (
      <div className="flex gap-2">
        {[true, false].map(b => (
          <button key={String(b)} type="button" onClick={() => set(b)} className="flex-1 rounded-lg py-2 text-sm font-medium"
            style={{ background: v === b ? '#0ea5e9' : '#f8fafc', color: v === b ? '#fff' : '#475569', border: '1px solid #e2e8f0' }}>{b ? 'Sim' : 'Não'}</button>
        ))}
      </div>
    )
    case 'lista': return (
      <select value={(v as string) ?? ''} onChange={e => set(e.target.value || null)} className={cls} style={inputStyle}>
        <option value="">Escolher…</option>
        {(c.opcoes ?? []).map(o => <option key={o} value={o}>{o}</option>)}
      </select>
    )
    default: return <input type={c.tipo === 'email' ? 'email' : c.tipo === 'link' ? 'url' : c.tipo === 'telefone' ? 'tel' : 'text'} value={(v as string) ?? ''} onChange={e => set(e.target.value)} className={cls} style={inputStyle} />
  }
}
