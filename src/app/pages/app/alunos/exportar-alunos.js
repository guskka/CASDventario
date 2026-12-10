import { descricaoDaExportacao } from '@/lib/exportar';
import { diaDeDataHora } from '@/lib/relatorio';
import { CURSOS, STATUS_ALUNO, TURMAS, rotulo } from './alunos-textos';

// Item 18a: a lista de alunos como está na tela, em PDF e Excel.

const turmaDoAluno = (aluno) => (aluno.turma ? rotulo(TURMAS, aluno.turma) : 'Sem turma');

export function relatorioListaAlunos(alunos, { filtros, ordem, mostrarInativos }) {
  return {
    titulo: 'Lista de alunos',
    descricao: descricaoDaExportacao('Alunos', ordem),
    arquivo: 'lista_alunos',
    filtros,
    aba: 'Alunos',
    paisagem: true,
    colunasFixas: 2, // RM e Nome
    resumo: [
      { rotulo: 'Alunos na lista', total: true },
      { rotulo: 'Sem turma', conta: { coluna: 'turma', igual: 'Sem turma' }, percentual: true },
      ...(mostrarInativos
        ? [{ rotulo: 'Inativos', conta: { coluna: 'status', igual: 'Inativo' }, percentual: true }]
        : []),
    ],
    agrupamentos: [
      {
        titulo: 'Alunos por curso',
        coluna: 'curso',
        categorias: CURSOS.map((c) => c.label),
        rotuloQuantidade: 'Alunos',
      },
      {
        titulo: 'Alunos por turma',
        coluna: 'turma',
        categorias: TURMAS.map((t) => t.label),
        rotuloQuantidade: 'Alunos',
      },
    ],
    vazio: 'Nenhum aluno com esses filtros.',
    linhas: alunos,
    colunas: [
      {
        titulo: 'RM',
        valor: (a) => a.rm_aluno,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 10,
        pdf: 18,
      },
      { titulo: 'Nome', valor: (a) => a.nome_completo, largura: 34 },
      { titulo: 'Email', valor: (a) => a.email, largura: 58 },
      {
        chave: 'curso',
        titulo: 'Curso',
        valor: (a) => rotulo(CURSOS, a.curso),
        largura: 15,
        pdf: 27,
      },
      { chave: 'turma', titulo: 'Turma', valor: turmaDoAluno, largura: 11, pdf: 20 },
      {
        chave: 'status',
        titulo: 'Status',
        valor: (a) => rotulo(STATUS_ALUNO, a.status),
        largura: 10,
        pdf: 18,
      },
      {
        titulo: 'Cadastrado em',
        valor: (a) => diaDeDataHora(a.criado_em),
        tipo: 'data',
        largura: 15,
        pdf: false,
      },
    ],
  };
}
