import { descricaoDaExportacao } from '@/lib/exportar';
import { diaDeData, diaDeDataHora } from '@/lib/relatorio';
import { CURSOS, TURMAS, rotulo } from '@/lib/alunos-textos';
import { diasParaDevolver, textoPrazo } from '@/lib/datas';
import { situacao, SITUACOES } from './emprestimos-textos';

// Item 19a: "Quem está com cada notebook". Todos os empréstimos em aberto
// (em andamento e atrasados), sem depender dos filtros da tela, com os
// atrasados em destaque. Sai em PDF e em Excel (lib/relatorio.js).

const primeiraMaiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

// A "Situação" do Excel: três grupos fixos, para filtrar e contar. O texto
// detalhado ("Atrasado há 3 dias") fica na coluna "Prazo".
const ATRASADO = 'Atrasado';
const VENCE_EM_BREVE = 'Vence em até 7 dias';
const NO_PRAZO = 'No prazo';
function grupoDoPrazo(dias) {
  if (dias < 0) return ATRASADO;
  return dias <= 7 ? VENCE_EM_BREVE : NO_PRAZO;
}
// cores das barras: vermelho = atrasado; laranja e azul = --grafico-* do Dashboard
const CORES_SITUACAO = {
  [ATRASADO]: '#B42318',
  [VENCE_EM_BREVE]: '#E7A22C',
  [NO_PRAZO]: '#3193B4',
};

export function relatorioQuemEstaComNotebook(emprestimos) {
  const abertos = emprestimos
    .filter((e) => e.situacao !== 'DEVOLVIDO')
    .map((e) => ({ ...e, dias: diasParaDevolver(e.previsao_devolucao) }))
    // do mais atrasado para o que vence por último
    .sort((a, b) => a.dias - b.dias || a.aluno.localeCompare(b.aluno, 'pt-BR'));

  return {
    titulo: 'Quem está com cada notebook',
    descricao: 'Todos os empréstimos em aberto, do mais atrasado para o que vence por último.',
    arquivo: 'relatorio_entrega_notebooks',
    aba: 'Empréstimos em aberto',
    paisagem: true,
    colunasFixas: 2, // Nº e Aluno
    resumo: [
      { rotulo: 'Notebooks emprestados', total: true },
      {
        rotulo: 'Atrasados',
        conta: { coluna: 'situacao', igual: ATRASADO },
        percentual: true,
        alerta: true,
      },
      {
        rotulo: 'Vencem em até 7 dias',
        conta: { coluna: 'situacao', igual: VENCE_EM_BREVE },
        percentual: true,
      },
    ],
    agrupamentos: [
      {
        titulo: 'Empréstimos por situação',
        coluna: 'situacao',
        categorias: [ATRASADO, VENCE_EM_BREVE, NO_PRAZO],
        rotuloQuantidade: 'Empréstimos',
        grafico: { cores: CORES_SITUACAO },
      },
      {
        titulo: 'Empréstimos por curso',
        coluna: 'curso',
        categorias: CURSOS.map((c) => c.label),
        rotuloQuantidade: 'Empréstimos',
        extra: { titulo: 'Atrasados', conta: { coluna: 'situacao', igual: ATRASADO } },
      },
    ],
    destaque: {
      linha: (e) => e.dias < 0,
      legenda: 'Linhas em vermelho: empréstimos atrasados.',
    },
    vazio: 'Nenhum notebook emprestado no momento.',
    linhas: abertos,
    colunas: [
      {
        titulo: 'Nº',
        valor: (e) => e.id_emprestimo_notebook,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 7,
        pdf: 11,
      },
      { titulo: 'Aluno', valor: (e) => e.aluno, largura: 34 },
      {
        titulo: 'RM',
        valor: (e) => e.rm_aluno,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 10,
        pdf: 18,
      },
      {
        chave: 'curso',
        titulo: 'Curso',
        valor: (e) => (e.aluno_detalhes ? rotulo(CURSOS, e.aluno_detalhes.curso) : null),
        largura: 15,
        pdf: 27,
      },
      {
        titulo: 'Turma',
        valor: (e) => {
          if (!e.aluno_detalhes) return null;
          return e.aluno_detalhes.turma ? rotulo(TURMAS, e.aluno_detalhes.turma) : 'Sem turma';
        },
        largura: 10,
        pdf: 18,
      },
      { titulo: 'Email do aluno', valor: (e) => e.aluno_detalhes?.email, largura: 58, pdf: false },
      {
        titulo: 'Notebook',
        valor: (e) => `nº ${e.id_notebook} · ${e.notebook}`,
        largura: 32,
      },
      {
        titulo: 'Emprestado em',
        valor: (e) => diaDeDataHora(e.data_entrega),
        tipo: 'data',
        largura: 15,
        pdf: 28,
      },
      {
        titulo: 'Devolver até',
        valor: (e) => diaDeData(e.previsao_devolucao),
        tipo: 'data',
        largura: 14,
        pdf: 25,
      },
      // No PDF, uma coluna só: "Atrasado há 3 dias".
      {
        titulo: 'Situação',
        valor: (e) => primeiraMaiuscula(textoPrazo(e.dias)),
        pdf: 33,
        excel: false,
        destacar: true,
      },
      // No Excel, o grupo (para filtrar e contar) e o prazo detalhado.
      {
        chave: 'situacao',
        titulo: 'Situação',
        valor: (e) => grupoDoPrazo(e.dias),
        largura: 19,
        pdf: false,
        destacar: true,
      },
      {
        titulo: 'Prazo',
        valor: (e) => primeiraMaiuscula(textoPrazo(e.dias)),
        largura: 19,
        pdf: false,
      },
      {
        titulo: 'Dias de atraso',
        valor: (e) => (e.dias < 0 ? -e.dias : null),
        tipo: 'numero',
        largura: 12,
        pdf: false,
      },
      { titulo: 'Registrado por', valor: (e) => e.registrado_por, largura: 24, pdf: false },
    ],
  };
}

// ---------------------------------------------------------------------------
// Item 18a: a lista de empréstimos como está na tela (busca, filtro e ordem),
// com os devolvidos também, se estiverem na tela.
// ---------------------------------------------------------------------------

const turmaDoAluno = (e) => {
  if (!e.aluno_detalhes) return null;
  return e.aluno_detalhes.turma ? rotulo(TURMAS, e.aluno_detalhes.turma) : 'Sem turma';
};
const contaSituacao = (valor) => ({ coluna: 'situacao', igual: situacao(valor).label });

export function relatorioListaEmprestimos(emprestimos, { filtros, ordem }) {
  const linhas = emprestimos.map((e) => ({
    ...e,
    dias: e.situacao === 'DEVOLVIDO' ? null : diasParaDevolver(e.previsao_devolucao),
  }));
  return {
    titulo: 'Lista de empréstimos',
    descricao: descricaoDaExportacao('Empréstimos', ordem),
    arquivo: 'lista_emprestimos',
    filtros,
    aba: 'Empréstimos',
    paisagem: true,
    colunasFixas: 2, // Nº e Aluno
    resumo: [
      { rotulo: 'Empréstimos na lista', total: true },
      { rotulo: 'Em andamento', conta: contaSituacao('EM_ANDAMENTO'), percentual: true },
      // item 18b: dos em andamento, os que vencem logo (como no Dashboard)
      {
        rotulo: 'Vencem em até 7 dias',
        conta: { coluna: 'venceEmBreve', igual: 'Sim' },
        percentual: true,
      },
      { rotulo: 'Atrasados', conta: contaSituacao('ATRASADO'), percentual: true, alerta: true },
      { rotulo: 'Devolvidos', conta: contaSituacao('DEVOLVIDO'), percentual: true },
    ],
    agrupamentos: [
      {
        titulo: 'Empréstimos por situação',
        coluna: 'situacao',
        categorias: SITUACOES.map((s) => s.label),
        rotuloQuantidade: 'Empréstimos',
        // atrasado em vermelho; azul e marrom = --grafico-* do Dashboard
        grafico: {
          cores: {
            [situacao('EM_ANDAMENTO').label]: '#3193B4',
            [situacao('ATRASADO').label]: '#B42318',
            [situacao('DEVOLVIDO').label]: '#A56A00',
          },
        },
      },
      {
        titulo: 'Empréstimos por curso',
        coluna: 'curso',
        categorias: CURSOS.map((c) => c.label),
        rotuloQuantidade: 'Empréstimos',
        extra: { titulo: 'Atrasados', conta: contaSituacao('ATRASADO') },
      },
    ],
    destaque: {
      linha: (e) => e.situacao === 'ATRASADO',
      legenda: 'Linhas em vermelho: empréstimos atrasados.',
    },
    vazio: 'Nenhum empréstimo com esses filtros.',
    linhas,
    colunas: [
      {
        titulo: 'Nº',
        valor: (e) => e.id_emprestimo_notebook,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 7,
        pdf: 11,
      },
      { titulo: 'Aluno', valor: (e) => e.aluno, largura: 34 },
      {
        titulo: 'RM',
        valor: (e) => e.rm_aluno,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 10,
        pdf: 18,
      },
      {
        chave: 'curso',
        titulo: 'Curso',
        valor: (e) => (e.aluno_detalhes ? rotulo(CURSOS, e.aluno_detalhes.curso) : null),
        largura: 15,
        pdf: false,
      },
      { titulo: 'Turma', valor: turmaDoAluno, largura: 10, pdf: false },
      { titulo: 'Notebook', valor: (e) => `nº ${e.id_notebook} · ${e.notebook}`, largura: 32 },
      {
        titulo: 'Emprestado em',
        valor: (e) => diaDeDataHora(e.data_entrega),
        tipo: 'data',
        largura: 15,
        pdf: 28,
      },
      {
        titulo: 'Devolver até',
        valor: (e) => diaDeData(e.previsao_devolucao),
        tipo: 'data',
        largura: 14,
        pdf: 25,
      },
      {
        titulo: 'Devolvido em',
        valor: (e) => diaDeDataHora(e.data_devolucao),
        tipo: 'data',
        largura: 14,
        pdf: 25,
      },
      {
        chave: 'situacao',
        titulo: 'Situação',
        valor: (e) => situacao(e.situacao).label,
        largura: 14,
        pdf: 25,
        destacar: true,
      },
      {
        titulo: 'Prazo',
        valor: (e) => (e.dias === null ? null : primeiraMaiuscula(textoPrazo(e.dias))),
        largura: 19,
        pdf: false,
      },
      {
        titulo: 'Dias de atraso',
        valor: (e) => (e.dias < 0 ? -e.dias : null),
        tipo: 'numero',
        largura: 12,
        pdf: false,
      },
      {
        chave: 'venceEmBreve',
        titulo: 'Vence em até 7 dias',
        // devolvido: vazio; atrasado: "Não" (já venceu)
        valor: (e) => (e.dias === null ? null : e.dias >= 0 && e.dias <= 7 ? 'Sim' : 'Não'),
        largura: 12,
        pdf: false,
      },
      { titulo: 'Registrado por', valor: (e) => e.registrado_por, largura: 24, pdf: false },
    ],
  };
}
