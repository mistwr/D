'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/hooks/use-auth'
import { Navbar } from '@/components/navbar'
import { Sidebar } from '@/components/sidebar'
import { GitBranch, Plus, Pencil, Trash2, Save, X, Circle, ArrowUp, ArrowDown, LayoutGrid, ListChecks } from 'lucide-react'
import { MODELOS, TIPOS_CAMPO, chaveDe, type Campo, type TipoCampo } from '@/lib/campos'

interface PipelineEstado { id?: string; nome: string; cor: string; is_final: boolean; ordem: number }
interface Pipeline { id: string; nome: string; segmento: string; descricao: string | null; cor: string; ativo: boolean; ordem: number; campos?: Campo[]; pipeline_estados: PipelineEstado[] }
interface Rascunho { id?: string; nome: string; descricao: string; cor: string; ativo: boolean; estados: PipelineEstado[]; campos: Campo[] }

const CORES = ['#0ea5e9', '#f97316', '#22c55e', '#ef4444', '#8b5cf6', '#f43f5e', '#eab308', '#64748b', '#06b6d4', '#ec4899']
const inputStyle = { background: '#f8fafc', border: '1px solid #e2e8f0' }

function mover<T>(arr: T[], i: number, dir: -1 | 1): T[] {
  const j = i + dir
  if (j < 0 || j >= arr.length) return arr
  const n = [...arr]
  ;[n[i], n[j]] = [n[j], n[i]]
  return n
}

export default function PipelinesPage() {
  const { user, loading: authLoading, authFetch } = useAuth('admin')
  const [pipelines, setPipelines] = useState<Pipeline[]>([])
  const [loading, setLoading] = useState(true)
  const [rascunho, setRascunho] = useState<Rascunho | null>(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!user) return
    void loadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  async function loadData() {
    try {
      const data = await authFetch('/api/pipelines').then(r => r.json())
      setPipelines(Array.isArray(data) ? data : [])
    } catch { }
    setLoading(false)
  }

  function novo(modelo: keyof typeof MODELOS) {
    const m = MODELOS[modelo]
    setErro('')
    setRascunho({
      nome: modelo === 'vazio' ? '' : m.nome.replace(/ \(.*\)/, ''),
      descricao: '', cor: m.cor, ativo: true,
      estados: m.estados.map((e, i) => ({ ...e, ordem: i })),
      campos: m.campos.map(c => ({ ...c, opcoes: c.opcoes ? [...c.opcoes] : undefined })),
    })
  }

  function editar(p: Pipeline) {
    setErro('')
    setRascunho({
      id: p.id, nome: p.nome, descricao: p.descricao || '', cor: p.cor, ativo: p.ativo,
      estados: [...(p.pipeline_estados || [])].sort((a, b) => a.ordem - b.ordem),
      campos: Array.isArray(p.campos) ? p.campos : [],
    })
  }

  async function guardar() {
    if (!rascunho) return
    if (rascunho.nome.trim().length < 2) { setErro('Dá um nome à campanha.'); return }
    if (rascunho.estados.length === 0) { setErro('Adiciona pelo menos uma etapa ao funil.'); return }
    setAGuardar(true); setErro('')
    const body = {
      ...(rascunho.id ? { id: rascunho.id } : {}),
      nome: rascunho.nome.trim(), descricao: rascunho.descricao.trim() || null, cor: rascunho.cor, ativo: rascunho.ativo,
      campos: rascunho.campos,
      estados: rascunho.estados.map(e => ({ id: e.id, nome: e.nome, cor: e.cor, is_final: e.is_final })),
      ...(rascunho.id ? {} : { ordem: pipelines.length + 1 }),
    }
    const res = await authFetch('/api/pipelines', { method: rascunho.id ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    setAGuardar(false)
    if (!res.ok) { const j = await res.json().catch(() => ({})); setErro(j.error || 'Não foi possível guardar.'); return }
    setRascunho(null)
    void loadData()
  }

  async function apagar(p: Pipeline) {
    if (!confirm(`Apagar a campanha "${p.nome}"? As leads ficam guardadas, mas saem deste funil.`)) return
    await authFetch(`/api/pipelines?id=${p.id}`, { method: 'DELETE' })
    void loadData()
  }

  if (authLoading || loading) {
    return <div className="flex items-center justify-center min-h-screen" style={{ background: '#f8fafc' }}><div className="animate-spin rounded-full h-10 w-10 border-b-2" style={{ borderColor: '#0ea5e9' }} /></div>
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <Navbar user={user} />
      <div className="flex">
        <Sidebar userRole="admin" isSuperAdmin={user?.is_superadmin} />
        <main className="flex-1 md:ml-64 pt-14 md:pt-16" style={{ minHeight: '100vh' }}>
          <div className="p-4 md:p-8">
            <div className="mb-6">
              <h1 className="text-2xl md:text-3xl font-bold" style={{ color: '#1e293b' }}>Campanhas e pipelines</h1>
              <p className="mt-1" style={{ color: '#64748b' }}>Cria a campanha que quiseres (imobiliário, automóveis, qualquer negócio) com o teu funil e os campos da ficha.</p>
            </div>

            {/* Criar */}
            <div className="rounded-2xl p-4 mb-6 shadow-sm" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
              <p className="text-sm font-semibold mb-3" style={{ color: '#1e293b' }}>Nova campanha a partir de</p>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(MODELOS) as (keyof typeof MODELOS)[]).map(k => (
                  <button key={k} onClick={() => novo(k)} className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
                    style={{ background: k === 'vazio' ? '#f1f5f9' : `${MODELOS[k].cor}15`, color: k === 'vazio' ? '#475569' : MODELOS[k].cor, border: '1px solid #e2e8f0' }}>
                    <Plus size={16} /> {MODELOS[k].nome}
                  </button>
                ))}
              </div>
              <p className="text-xs mt-2" style={{ color: '#94a3b8' }}>Os modelos já trazem etapas e campos prontos. Podes mudar tudo antes e depois de guardar.</p>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-3 gap-3 mb-6">
              {[
                { v: pipelines.length, l: 'Campanhas', icon: GitBranch, c: '#0ea5e9', bg: '#e0f2fe' },
                { v: pipelines.reduce((a, p) => a + (p.pipeline_estados?.length || 0), 0), l: 'Etapas', icon: Circle, c: '#22c55e', bg: '#dcfce7' },
                { v: pipelines.reduce((a, p) => a + (Array.isArray(p.campos) ? p.campos.length : 0), 0), l: 'Campos', icon: ListChecks, c: '#f59e0b', bg: '#fef3c7' },
              ].map(s => (
                <div key={s.l} className="rounded-2xl p-4 shadow-sm" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl mb-2" style={{ background: s.bg }}><s.icon size={18} style={{ color: s.c }} /></div>
                  <p className="text-xl font-bold" style={{ color: '#1e293b' }}>{s.v}</p>
                  <p className="text-xs" style={{ color: '#64748b' }}>{s.l}</p>
                </div>
              ))}
            </div>

            {/* Lista */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {pipelines.map(p => {
                const campos = Array.isArray(p.campos) ? p.campos : []
                return (
                  <div key={p.id} className="rounded-2xl shadow-sm overflow-hidden flex flex-col" style={{ background: '#ffffff', border: '1px solid #e2e8f0', opacity: p.ativo ? 1 : 0.6 }}>
                    <div className="p-4" style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="w-3 h-3 rounded-full shrink-0" style={{ background: p.cor }} />
                          <h3 className="font-semibold truncate" style={{ color: '#1e293b' }}>{p.nome}</h3>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => editar(p)} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="Editar"><Pencil size={14} style={{ color: '#64748b' }} /></button>
                          <button onClick={() => apagar(p)} className="p-1.5 rounded-lg hover:bg-red-50" aria-label="Apagar"><Trash2 size={14} style={{ color: '#ef4444' }} /></button>
                        </div>
                      </div>
                      {p.descricao && <p className="text-xs" style={{ color: '#64748b' }}>{p.descricao}</p>}
                      {!p.ativo && <span className="text-xs px-2 py-0.5 rounded" style={{ background: '#fee2e2', color: '#ef4444' }}>Inativa</span>}
                    </div>
                    <div className="p-4 flex-1 space-y-3">
                      <div>
                        <p className="text-xs font-medium mb-1.5" style={{ color: '#94a3b8' }}>FUNIL ({p.pipeline_estados?.length || 0})</p>
                        <div className="flex flex-wrap gap-1.5">
                          {[...(p.pipeline_estados || [])].sort((a, b) => a.ordem - b.ordem).map((e, i) => (
                            <span key={i} className="text-xs px-2 py-1 rounded-full font-medium" style={{ background: e.cor + '20', color: e.cor }}>{e.nome}</span>
                          ))}
                          {(!p.pipeline_estados || p.pipeline_estados.length === 0) && <span className="text-xs" style={{ color: '#94a3b8' }}>Sem etapas — carrega no lápis para as criar</span>}
                        </div>
                      </div>
                      {campos.length > 0 && (
                        <div>
                          <p className="text-xs font-medium mb-1.5" style={{ color: '#94a3b8' }}>CAMPOS DA FICHA ({campos.length})</p>
                          <p className="text-xs" style={{ color: '#475569' }}>{campos.map(c => c.nome).join(' · ')}</p>
                        </div>
                      )}
                    </div>
                    <Link href={`/admin/pipelines/${p.id}`} className="flex items-center justify-center gap-2 py-3 text-sm font-semibold"
                      style={{ background: `${p.cor}12`, color: p.cor, borderTop: '1px solid #f1f5f9' }}>
                      <LayoutGrid size={16} /> Abrir quadro
                    </Link>
                  </div>
                )
              })}
            </div>
          </div>
        </main>
      </div>

      {rascunho && (
        <Editor r={rascunho} setR={setRascunho} erro={erro} aGuardar={aGuardar} onGuardar={guardar} onFechar={() => setRascunho(null)} />
      )}
    </div>
  )
}

function Editor({ r, setR, erro, aGuardar, onGuardar, onFechar }: {
  r: Rascunho; setR: (r: Rascunho) => void; erro: string; aGuardar: boolean; onGuardar: () => void; onFechar: () => void
}) {
  const [etapa, setEtapa] = useState({ nome: '', cor: '#64748b', is_final: false })
  const [campo, setCampo] = useState<{ nome: string; tipo: TipoCampo; opcoes: string; obrigatorio: boolean; no_cartao: boolean }>({ nome: '', tipo: 'texto', opcoes: '', obrigatorio: false, no_cartao: false })
  const [erroCampo, setErroCampo] = useState('')

  function addEtapa() {
    if (!etapa.nome.trim()) return
    setR({ ...r, estados: [...r.estados, { nome: etapa.nome.trim(), cor: etapa.cor, is_final: etapa.is_final, ordem: r.estados.length }] })
    setEtapa({ nome: '', cor: '#64748b', is_final: false })
  }

  function addCampo() {
    setErroCampo('')
    if (campo.nome.trim().length < 2) { setErroCampo('Escreve o nome do campo.'); return }
    const opcoes = campo.tipo === 'lista' ? campo.opcoes.split(',').map(o => o.trim()).filter(Boolean) : undefined
    if (campo.tipo === 'lista' && !opcoes?.length) { setErroCampo('Escreve as opções separadas por vírgulas.'); return }
    let chave = chaveDe(campo.nome)
    const usadas = new Set(r.campos.map(c => c.chave))
    for (let i = 2; usadas.has(chave); i++) chave = `${chaveDe(campo.nome)}_${i}`
    setR({ ...r, campos: [...r.campos, { chave, nome: campo.nome.trim(), tipo: campo.tipo, opcoes, obrigatorio: campo.obrigatorio, no_cartao: campo.no_cartao }] })
    setCampo({ nome: '', tipo: 'texto', opcoes: '', obrigatorio: false, no_cartao: false })
  }

  const setCampoAt = (i: number, patch: Partial<Campo>) => setR({ ...r, campos: r.campos.map((c, k) => (k === i ? { ...c, ...patch } : c)) })
  const setEtapaAt = (i: number, patch: Partial<PipelineEstado>) => setR({ ...r, estados: r.estados.map((e, k) => (k === i ? { ...e, ...patch } : e)) })

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/50 md:p-4">
      <div className="w-full max-w-2xl rounded-t-2xl md:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto" style={{ background: '#ffffff' }}>
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4" style={{ background: '#ffffff', borderBottom: '1px solid #f1f5f9' }}>
          <h3 className="text-lg font-bold" style={{ color: '#1e293b' }}>{r.id ? 'Editar campanha' : 'Nova campanha'}</h3>
          <button onClick={onFechar} className="p-1.5 rounded-lg hover:bg-slate-100" aria-label="Fechar"><X size={18} /></button>
        </div>

        <div className="p-5 space-y-6">
          {/* Dados */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#475569' }}>Nome</label>
              <input value={r.nome} onChange={e => setR({ ...r, nome: e.target.value })} placeholder="Ex.: Imobiliário — Casas Porto"
                className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1" style={{ color: '#475569' }}>Descrição (opcional)</label>
              <input value={r.descricao} onChange={e => setR({ ...r, descricao: e.target.value })} className="w-full rounded-lg px-3 py-2.5 text-sm" style={inputStyle} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {CORES.map(c => (
                <button key={c} onClick={() => setR({ ...r, cor: c })} aria-label={c} className="w-7 h-7 rounded-lg"
                  style={{ background: c, border: r.cor === c ? '3px solid #1e293b' : '2px solid transparent' }} />
              ))}
              <label className="ml-auto flex items-center gap-2 text-sm" style={{ color: '#475569' }}>
                <input type="checkbox" checked={r.ativo} onChange={e => setR({ ...r, ativo: e.target.checked })} /> Ativa
              </label>
            </div>
          </div>

          {/* Funil */}
          <div>
            <p className="text-sm font-semibold mb-2" style={{ color: '#1e293b' }}>Etapas do funil</p>
            <div className="space-y-1.5 mb-3">
              {r.estados.map((e, i) => (
                <div key={e.id ?? `n${i}`} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: '#f8fafc' }}>
                  <div className="flex flex-col">
                    <button onClick={() => setR({ ...r, estados: mover(r.estados, i, -1) })} disabled={i === 0} className="disabled:opacity-30" aria-label="Subir"><ArrowUp size={12} /></button>
                    <button onClick={() => setR({ ...r, estados: mover(r.estados, i, 1) })} disabled={i === r.estados.length - 1} className="disabled:opacity-30" aria-label="Descer"><ArrowDown size={12} /></button>
                  </div>
                  <input type="color" value={e.cor} onChange={ev => setEtapaAt(i, { cor: ev.target.value })} className="h-6 w-6 rounded border-0 bg-transparent p-0" aria-label="Cor" />
                  <input value={e.nome} onChange={ev => setEtapaAt(i, { nome: ev.target.value })} className="flex-1 min-w-0 rounded-md px-2 py-1 text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0' }} />
                  <label className="flex items-center gap-1 text-xs" style={{ color: '#64748b' }}>
                    <input type="checkbox" checked={e.is_final} onChange={ev => setEtapaAt(i, { is_final: ev.target.checked })} /> Final
                  </label>
                  <button onClick={() => setR({ ...r, estados: r.estados.filter((_, k) => k !== i) })} className="p-1" aria-label="Tirar etapa"><X size={14} style={{ color: '#ef4444' }} /></button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input placeholder="Nova etapa (ex.: Visita agendada)" value={etapa.nome} onChange={e => setEtapa({ ...etapa, nome: e.target.value })}
                onKeyDown={e => { if (e.key === 'Enter') addEtapa() }} className="flex-1 min-w-0 rounded-lg px-3 py-2 text-sm" style={inputStyle} />
              <input type="color" value={etapa.cor} onChange={e => setEtapa({ ...etapa, cor: e.target.value })} className="h-9 w-9 rounded-lg" style={inputStyle} aria-label="Cor" />
              <button onClick={addEtapa} className="px-3 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#0ea5e9' }}>+</button>
            </div>
            <p className="text-xs mt-1" style={{ color: '#94a3b8' }}>&quot;Final&quot; = negócio fechado ou perdido. Tirar uma etapa não apaga as leads: ficam &quot;sem etapa&quot;.</p>
          </div>

          {/* Campos */}
          <div>
            <p className="text-sm font-semibold mb-1" style={{ color: '#1e293b' }}>Campos da ficha</p>
            <p className="text-xs mb-2" style={{ color: '#94a3b8' }}>O que os comerciais preenchem em cada lead desta campanha (além de nome, telefone e email).</p>
            <div className="space-y-1.5 mb-3">
              {r.campos.length === 0 && <p className="text-xs py-2" style={{ color: '#94a3b8' }}>Ainda sem campos.</p>}
              {r.campos.map((c, i) => (
                <div key={c.chave} className="flex flex-wrap items-center gap-2 p-2 rounded-lg" style={{ background: '#f8fafc' }}>
                  <div className="flex flex-col">
                    <button onClick={() => setR({ ...r, campos: mover(r.campos, i, -1) })} disabled={i === 0} className="disabled:opacity-30" aria-label="Subir"><ArrowUp size={12} /></button>
                    <button onClick={() => setR({ ...r, campos: mover(r.campos, i, 1) })} disabled={i === r.campos.length - 1} className="disabled:opacity-30" aria-label="Descer"><ArrowDown size={12} /></button>
                  </div>
                  <div className="flex-1 min-w-[9rem]">
                    <input value={c.nome} onChange={e => setCampoAt(i, { nome: e.target.value })} className="w-full rounded-md px-2 py-1 text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0' }} />
                    <p className="text-[11px] mt-0.5" style={{ color: '#94a3b8' }}>
                      {TIPOS_CAMPO.find(t => t.value === c.tipo)?.label}{c.tipo === 'lista' && c.opcoes ? `: ${c.opcoes.join(', ')}` : ''}
                    </p>
                  </div>
                  <label className="flex items-center gap-1 text-xs" style={{ color: '#64748b' }}>
                    <input type="checkbox" checked={!!c.obrigatorio} onChange={e => setCampoAt(i, { obrigatorio: e.target.checked })} /> Obrigatório
                  </label>
                  <label className="flex items-center gap-1 text-xs" style={{ color: '#64748b' }}>
                    <input type="checkbox" checked={!!c.no_cartao} onChange={e => setCampoAt(i, { no_cartao: e.target.checked })} /> No cartão
                  </label>
                  <button onClick={() => setR({ ...r, campos: r.campos.filter((_, k) => k !== i) })} className="p-1" aria-label={`Tirar ${c.nome}`}><Trash2 size={14} style={{ color: '#ef4444' }} /></button>
                </div>
              ))}
            </div>
            <div className="rounded-xl p-3 space-y-2" style={{ background: '#f1f5f9' }}>
              <div className="grid gap-2 sm:grid-cols-2">
                <input placeholder="Nome do campo (ex.: Tipologia)" value={campo.nome} onChange={e => setCampo({ ...campo, nome: e.target.value })}
                  className="rounded-lg px-3 py-2 text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0' }} />
                <select value={campo.tipo} onChange={e => setCampo({ ...campo, tipo: e.target.value as TipoCampo })}
                  className="rounded-lg px-3 py-2 text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0' }}>
                  {TIPOS_CAMPO.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </div>
              {campo.tipo === 'lista' && (
                <input placeholder="Opções separadas por vírgulas: T1, T2, T3" value={campo.opcoes} onChange={e => setCampo({ ...campo, opcoes: e.target.value })}
                  className="w-full rounded-lg px-3 py-2 text-sm" style={{ background: '#fff', border: '1px solid #e2e8f0' }} />
              )}
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1 text-xs" style={{ color: '#475569' }}><input type="checkbox" checked={campo.obrigatorio} onChange={e => setCampo({ ...campo, obrigatorio: e.target.checked })} /> Obrigatório</label>
                <label className="flex items-center gap-1 text-xs" style={{ color: '#475569' }}><input type="checkbox" checked={campo.no_cartao} onChange={e => setCampo({ ...campo, no_cartao: e.target.checked })} /> Mostrar no cartão do quadro</label>
                <button onClick={addCampo} className="ml-auto flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium text-white" style={{ background: '#0ea5e9' }}><Plus size={14} /> Adicionar campo</button>
              </div>
              {erroCampo && <p className="text-xs" style={{ color: '#dc2626' }}>{erroCampo}</p>}
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 flex items-center justify-end gap-3 px-5 py-4" style={{ background: '#ffffff', borderTop: '1px solid #f1f5f9' }}>
          {erro && <p role="alert" className="mr-auto text-sm" style={{ color: '#dc2626' }}>{erro}</p>}
          <button onClick={onFechar} className="px-4 py-2 rounded-lg text-sm font-medium" style={{ color: '#64748b' }}>Cancelar</button>
          <button onClick={onGuardar} disabled={aGuardar} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-60" style={{ background: '#0ea5e9' }}>
            <Save size={14} /> {aGuardar ? 'A guardar…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  )
}
