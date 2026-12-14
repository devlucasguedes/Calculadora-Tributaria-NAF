import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import Login from '../src/Pages/Login'
import Cadastro from '../src/Pages/Cadastro'
import Comparativo from '../src/Pages/Comparativo'
import Historico from '../src/Pages/Historico'
import Navbar from '../src/components/Navbar'
import api from '../src/services/api'
import respostaSimulacao from './fixtures/simulacao.json'

// Componentes, hooks e navegação reais; somente as respostas da API são simuladas.
vi.mock('../src/services/api', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}))

const profissoes = [
  { codigo: 'psicologo', nome: 'Psicólogo(a)', utilizaFatorR: true, permiteComparativo: true, anexo: 'III' },
  { codigo: 'advogado', nome: 'Advogado(a)', utilizaFatorR: false, permiteComparativo: true, anexo: 'IV' },
]

function RotaAtual() {
  return <output aria-label="Rota atual">{useLocation().pathname}</output>
}

function renderizar(pagina, rota) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <RotaAtual />
      <Routes>
        <Route path={rota} element={pagina} />
        <Route path="*" element={<h1>Página de destino</h1>} />
      </Routes>
    </MemoryRouter>,
  )
}

function entrar() {
  localStorage.setItem('token', 'token-exclusivo-de-teste')
  localStorage.setItem('user', JSON.stringify({ id: 'pessoa-teste', name: 'Pessoa Teste' }))
}

async function responderConsulta(url, config) {
  if (url === '/api/profissoes') return { data: profissoes }
  if (url === '/api/parametros') {
    return { data: { ano: Number(config.params.ano), limiteRendaMensal: 15000 } }
  }
  if (url === '/api/simulacoes') return { data: [] }
  throw new Error(`Consulta inesperada no teste: ${url}`)
}

beforeEach(() => {
  localStorage.clear()
  api.get.mockImplementation(responderConsulta)
  api.post.mockRejectedValue(new Error('POST não configurado neste teste'))
  api.delete.mockRejectedValue(new Error('DELETE não configurado neste teste'))
})

describe('Interface com React Testing Library', () => {
  test('login vazio exibe os campos obrigatórios sem enviar credenciais', async () => {
    const usuario = userEvent.setup()
    renderizar(<Login />, '/login')

    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(screen.getByText('Por favor, preencha o campo de email.')).toBeInTheDocument()
    expect(screen.getByText('Por favor, preencha o campo de senha.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
    expect(localStorage.getItem('token')).toBeNull()
  })

  test('login válido envia credenciais, salva a sessão e navega para Home', async () => {
    const usuario = userEvent.setup()
    const pessoa = { id: 'pessoa-teste', name: 'Pessoa Teste', email: 'pessoa@example.test' }
    api.post.mockResolvedValue({ data: { token: 'token-retornado-pela-api', user: pessoa } })
    renderizar(<Login />, '/login')

    await usuario.type(screen.getByLabelText('Email'), pessoa.email)
    await usuario.type(screen.getByLabelText('Senha'), 'senha-de-teste')
    await usuario.click(screen.getByRole('button', { name: 'Entrar' }))

    await waitFor(() => expect(screen.getByLabelText('Rota atual')).toHaveTextContent('/Home'))
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/auth/login', { email: pessoa.email, password: 'senha-de-teste' })
    expect(localStorage.getItem('token')).toBe('token-retornado-pela-api')
    expect(JSON.parse(localStorage.getItem('user'))).toEqual(pessoa)
  })

  test('cadastro recusa senhas diferentes sem criar a conta', async () => {
    const usuario = userEvent.setup()
    renderizar(<Cadastro />, '/cadastro')

    await usuario.type(screen.getByLabelText('Nome Completo'), 'Pessoa Teste')
    await usuario.type(screen.getByLabelText('Email'), 'pessoa@example.test')
    await usuario.type(screen.getByLabelText('Senha', { exact: true }), 'senha-original')
    await usuario.type(screen.getByLabelText('Confirmar Senha'), 'senha-diferente')
    await usuario.click(screen.getByRole('button', { name: 'Cadastrar' }))

    expect(screen.getByText('As senhas não coincidem.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Rota atual')).toHaveTextContent('/cadastro')
  })

  test('comparativo envia os dados preenchidos e mostra os valores recebidos da API', async () => {
    const usuario = userEvent.setup()
    entrar()
    api.post.mockResolvedValue({ data: structuredClone(respostaSimulacao) })
    renderizar(<Comparativo />, '/comparativo')

    const analisar = screen.getByRole('button', { name: 'Analisar Vantagem Tributária' })
    await waitFor(() => expect(analisar).toBeEnabled())
    expect(screen.getByRole('option', { name: 'Psicólogo(a)' })).toBeInTheDocument()
    await usuario.selectOptions(screen.getByLabelText('Sua Profissão'), 'psicologo')
    await usuario.type(screen.getByLabelText('Renda Mensal (R$)'), '10000')
    await usuario.type(screen.getByLabelText('Custos Dedutíveis (R$)'), '1000')
    await usuario.type(screen.getByLabelText(/Folha \/ pró-labore mensal/), '2800')
    await usuario.type(screen.getByLabelText('Pró-labore do titular'), '2800')
    const ano = screen.getByLabelText('Ano de referência').value
    await usuario.click(analisar)

    expect(await screen.findByText('A melhor opção para você é:')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledExactlyOnceWith('/api/simulacoes', {
      profissao: 'psicologo', ano: Number(ano), rendaMensal: '10000', custosMensais: '1000',
      folhaPagamento: '2800', proLabore: '2800', cumpreObrigacoesAcessorias: true,
    })
    expect(screen.getByText('R$ 2795.22')).toBeInTheDocument()
    expect(screen.getByText('R$ 908.00')).toBeInTheDocument()
    expect(screen.getByText(/1\.887,22/)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Memória tributária completa' })).toHaveTextContent('Total PF: R$ 2.795,22')
    expect(screen.getByRole('button', { name: 'Baixar relatório em PDF' })).toBeEnabled()
  })

  test('comparativo bloqueia o cálculo quando os parâmetros falham e permite tentar novamente', async () => {
    const usuario = userEvent.setup()
    entrar()
    let falhar = true
    api.get.mockImplementation((url, config) => {
      if (url === '/api/parametros' && falhar) {
        return Promise.reject({ response: { data: { error: 'Parâmetros indisponíveis para este ano.' } } })
      }
      return responderConsulta(url, config)
    })
    renderizar(<Comparativo />, '/comparativo')

    const alerta = await screen.findByRole('alert')
    expect(alerta).toHaveTextContent('Parâmetros indisponíveis para este ano.')
    const analisar = screen.getByRole('button', { name: 'Analisar Vantagem Tributária' })
    expect(analisar).toBeDisabled()
    await usuario.click(analisar)
    expect(api.post).not.toHaveBeenCalled()

    falhar = false
    await usuario.click(within(alerta).getByRole('button', { name: 'Tentar novamente' }))
    await waitFor(() => expect(analisar).toBeEnabled())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  test('histórico vazio desabilita exportação e oferece acesso ao primeiro cálculo', async () => {
    const usuario = userEvent.setup()
    entrar()
    renderizar(<Historico />, '/historico')

    expect(await screen.findByText('Você ainda não realizou nenhuma simulação.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar histórico (CSV)' })).toBeDisabled()
    await usuario.click(screen.getByRole('button', { name: 'Fazer Primeiro Cálculo' }))
    expect(screen.getByLabelText('Rota atual')).toHaveTextContent('/comparativo')
  })

  test('histórico abre detalhes e remove a simulação somente após confirmar a exclusão', async () => {
    const usuario = userEvent.setup()
    entrar()
    const registro = structuredClone(respostaSimulacao.simulacao)
    registro.memoria = structuredClone(respostaSimulacao.memoria)
    api.get.mockImplementation((url, config) => {
      if (url === '/api/simulacoes') return Promise.resolve({ data: [registro] })
      if (url === `/api/simulacoes/${registro.id}`) return Promise.resolve({ data: registro })
      return responderConsulta(url, config)
    })
    api.delete.mockResolvedValue({ status: 204 })
    renderizar(<Historico />, '/historico')

    const tabela = await screen.findByRole('table')
    expect(within(tabela).getByRole('cell', { name: 'Psicólogo(a)' })).toBeInTheDocument()
    await usuario.click(within(tabela).getByRole('button', { name: 'Ver detalhes' }))
    const detalhe = screen.getByRole('region', { name: 'Detalhes da simulação' })
    await usuario.click(await within(detalhe).findByRole('button', { name: 'Excluir simulação' }))
    expect(api.delete).not.toHaveBeenCalled()
    await usuario.click(within(detalhe).getByRole('button', { name: 'Confirmar exclusão' }))

    expect(await screen.findByText('Simulação excluída.')).toBeInTheDocument()
    expect(api.delete).toHaveBeenCalledExactlyOnceWith(`/api/simulacoes/${registro.id}`)
    expect(screen.getByText('Você ainda não realizou nenhuma simulação.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Detalhes da simulação' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Exportar histórico (CSV)' })).toBeDisabled()
  })

  test('sair limpa a sessão, mantém o tema escolhido e navega para a página pública', async () => {
    const usuario = userEvent.setup()
    entrar()
    renderizar(<Navbar />, '/Home')

    const tema = screen.getByRole('switch', { name: 'Tema escuro' })
    await usuario.click(tema)
    expect(tema).toBeChecked()
    expect(document.documentElement).toHaveAttribute('data-tema', 'escuro')
    await usuario.click(screen.getByRole('button', { name: 'Sair' }))

    expect(localStorage.getItem('naf-tema')).toBe('escuro')
    expect(localStorage.getItem('token')).toBeNull()
    expect(localStorage.getItem('user')).toBeNull()
    expect(screen.getByLabelText('Rota atual').textContent).toBe('/')
    expect(api.post).not.toHaveBeenCalled()
  })
})
