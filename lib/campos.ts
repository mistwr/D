// Campos personalizados que o admin define em cada campanha/pipeline (ficam em pipelines.campos)

export type TipoCampo = 'texto' | 'texto_longo' | 'numero' | 'valor' | 'data' | 'lista' | 'sim_nao' | 'telefone' | 'email' | 'link'

export interface Campo {
  chave: string
  nome: string
  tipo: TipoCampo
  opcoes?: string[]
  obrigatorio?: boolean
  no_cartao?: boolean
}

export const TIPOS_CAMPO: { value: TipoCampo; label: string }[] = [
  { value: 'texto', label: 'Texto' },
  { value: 'texto_longo', label: 'Texto longo' },
  { value: 'numero', label: 'Número' },
  { value: 'valor', label: 'Valor (€)' },
  { value: 'data', label: 'Data' },
  { value: 'lista', label: 'Lista de opções' },
  { value: 'sim_nao', label: 'Sim / Não' },
  { value: 'telefone', label: 'Telefone' },
  { value: 'email', label: 'Email' },
  { value: 'link', label: 'Link' },
]

export function chaveDe(nome: string) {
  return nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40) || 'campo'
}

export function mostrarValor(c: Campo, v: unknown): string {
  if (v === null || v === undefined || v === '') return ''
  if (c.tipo === 'valor') { const n = Number(v); return Number.isFinite(n) ? n.toLocaleString('pt-PT', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }) : String(v) }
  if (c.tipo === 'numero') { const n = Number(v); return Number.isFinite(n) ? n.toLocaleString('pt-PT') : String(v) }
  if (c.tipo === 'sim_nao') return v === true ? 'Sim' : 'Não'
  if (c.tipo === 'data') { const d = new Date(String(v)); return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString('pt-PT') }
  return String(v)
}

type Estado = { nome: string; cor: string; is_final: boolean }

export const MODELOS: Record<string, { nome: string; cor: string; estados: Estado[]; campos: Campo[] }> = {
  imobiliario: {
    nome: 'Imobiliário (casas)',
    cor: '#8b5cf6',
    estados: [
      { nome: 'Novo contacto', cor: '#64748b', is_final: false },
      { nome: 'Qualificado', cor: '#0ea5e9', is_final: false },
      { nome: 'Visita agendada', cor: '#8b5cf6', is_final: false },
      { nome: 'Proposta', cor: '#f97316', is_final: false },
      { nome: 'CPCV', cor: '#06b6d4', is_final: false },
      { nome: 'Escritura', cor: '#22c55e', is_final: true },
      { nome: 'Perdido', cor: '#ef4444', is_final: true },
    ],
    campos: [
      { chave: 'negocio', nome: 'Negócio', tipo: 'lista', opcoes: ['Venda', 'Arrendamento', 'Compra'], no_cartao: true },
      { chave: 'tipologia', nome: 'Tipologia', tipo: 'lista', opcoes: ['T0', 'T1', 'T2', 'T3', 'T4', 'T5+', 'Moradia', 'Terreno', 'Loja/Escritório'], no_cartao: true },
      { chave: 'preco', nome: 'Preço', tipo: 'valor', no_cartao: true },
      { chave: 'localizacao', nome: 'Localização', tipo: 'texto', obrigatorio: true },
      { chave: 'area', nome: 'Área (m²)', tipo: 'numero' },
      { chave: 'casas_banho', nome: 'Casas de banho', tipo: 'numero' },
      { chave: 'estado_imovel', nome: 'Estado do imóvel', tipo: 'lista', opcoes: ['Novo', 'Usado', 'Para recuperar', 'Em construção'] },
      { chave: 'certificado', nome: 'Certificado energético', tipo: 'lista', opcoes: ['A+', 'A', 'B', 'B-', 'C', 'D', 'E', 'F'] },
      { chave: 'garagem', nome: 'Garagem', tipo: 'sim_nao' },
      { chave: 'data_visita', nome: 'Data da visita', tipo: 'data' },
      { chave: 'link_anuncio', nome: 'Link do anúncio', tipo: 'link' },
    ],
  },
  automoveis: {
    nome: 'Automóveis',
    cor: '#0ea5e9',
    estados: [
      { nome: 'Novo contacto', cor: '#64748b', is_final: false },
      { nome: 'Test drive', cor: '#0ea5e9', is_final: false },
      { nome: 'Proposta', cor: '#f97316', is_final: false },
      { nome: 'Financiamento', cor: '#8b5cf6', is_final: false },
      { nome: 'Entregue', cor: '#22c55e', is_final: true },
      { nome: 'Perdido', cor: '#ef4444', is_final: true },
    ],
    campos: [
      { chave: 'marca', nome: 'Marca', tipo: 'texto', no_cartao: true },
      { chave: 'modelo', nome: 'Modelo', tipo: 'texto', no_cartao: true },
      { chave: 'ano', nome: 'Ano', tipo: 'numero' },
      { chave: 'km', nome: 'Quilómetros', tipo: 'numero' },
      { chave: 'preco', nome: 'Preço', tipo: 'valor', no_cartao: true },
      { chave: 'combustivel', nome: 'Combustível', tipo: 'lista', opcoes: ['Gasolina', 'Gasóleo', 'Híbrido', 'Elétrico', 'GPL'] },
      { chave: 'retoma', nome: 'Tem retoma', tipo: 'sim_nao' },
    ],
  },
  vazio: {
    nome: 'Em branco',
    cor: '#0ea5e9',
    estados: [
      { nome: 'Novo', cor: '#64748b', is_final: false },
      { nome: 'Em contacto', cor: '#0ea5e9', is_final: false },
      { nome: 'Proposta', cor: '#f97316', is_final: false },
      { nome: 'Ganho', cor: '#22c55e', is_final: true },
      { nome: 'Perdido', cor: '#ef4444', is_final: true },
    ],
    campos: [],
  },
}
