'use client'

import { useEffect, useState } from 'react'

// Tema de Natal do CRM: faixa fina com as cores da época no topo e neve muito discreta.
// Só aparece de 20/11 a 6/1 e desliga-se sozinho. Respeita "reduzir movimento".
export function epocaNatal(d = new Date()) {
  const m = d.getMonth(), dia = d.getDate()
  return (m === 10 && dia >= 20) || m === 11 || (m === 0 && dia <= 6)
}

// As decorações de Natal (faixa, neve e trenó) foram retiradas a pedido; fica só a saudação "Boas Festas".
export function NatalTheme() {
  return null
}

export function NatalTag({ inverse = false }: { inverse?: boolean }) {
  const [ativo, setAtivo] = useState(false)
  useEffect(() => { setAtivo(epocaNatal()) }, [])
  if (!ativo) return null
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 3, fontSize: 10, fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase', color: inverse ? '#e7b95f' : '#a8741e' }}>
      <span aria-hidden>✨</span>
      Boas Festas
    </span>
  )
}
