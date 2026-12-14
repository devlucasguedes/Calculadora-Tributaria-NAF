import { useState } from 'react'

export default function SeletorTema() {
  const [escuro, setEscuro] = useState(() => document.documentElement.dataset.tema === 'escuro')

  function alternarTema() {
    const tema = escuro ? 'claro' : 'escuro'
    document.documentElement.dataset.tema = tema
    setEscuro(!escuro)
    try {
      localStorage.setItem('naf-tema', tema)
    } catch {
      // A troca continua funcionando nesta página sem armazenamento persistente.
    }
  }

  return (
    <button
      type="button"
      role="switch"
      aria-label="Tema escuro"
      aria-checked={escuro}
      title={escuro ? 'Ativar tema claro' : 'Ativar tema escuro'}
      onClick={alternarTema}
      className="seletor-tema"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
      </svg>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
        <path d="M20.8 14.2A9 9 0 0 1 9.8 3.2a9 9 0 1 0 11 11Z" />
      </svg>
    </button>
  )
}
