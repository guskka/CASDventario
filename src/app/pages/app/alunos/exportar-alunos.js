import { descricaoDaExportacao } from '@/lib/exportar';
import { diaDeDataHora } from '@/lib/relatorio';
import { PENDENTE, RECEBIDO } from '../entregas/exportar-entregas';
import { CURSOS, STATUS_ALUNO, TURMAS, rotulo } from './alunos-textos';

// Item 18a: a lista de alunos como está na tela, em PDF e Excel.
// Item 18b: o resumo também mostra quem está com notebook, os inativos
// escondidos e, para cada material do ano, quantos receberam e quantos faltam.

const turmaDoAluno = (aluno) => (aluno.turma ? rotulo(TURMAS, aluno.turma) : 'Sem turma');
const SIM = 'Sim';
const NAO = 'Não';

// alunos: as linhas da tela. Para o resumo (item 18b):
//   inativosEscondidos: inativos que passariam pelos filtros, mas estão escondidos
//   emprestimos, materiais (/estoques/resumo) e entregas: das listas da API
//   ano: os materiais deste ano letivo entram no quadro "Materiais de <ano>"
export function relatorioListaAlunos(
  alunos,
  {
    filtros,
    ordem,
    mostrarInativos,
    inativosEscondidos = 0,
    emprestimos = [],
    materiais = [],
    entregas = [],
    ano = new Date().getFullYear(),
  },
) {
  // o notebook com cada aluno (empréstimo em aberto: um por aluno, no máximo)
  const emprestimoDoAluno = new Map(
    emprestimos.filter((e) => e.situacao !== 'DEVOLVIDO').map((e) => [e.rm_aluno, e]),
  );
  // os materiais do ano e quem já recebeu cada um (o nome do material é único)
  const doAno = materiais.filter((m) => m.ano_letivo_material === ano);
  const recebeu = new Set(entregas.map((e) => `${e.rm_aluno}|${e.material}`));
  // como na tela Entregas: só aluno ativo fica "Pendente"
  const situacaoNoMaterial = (aluno, material) => {
    if (recebeu.has(`${aluno.rm_aluno}|${material.nome}`)) return RECEBIDO;
    return aluno.status === 'ATIVO' ? PENDENTE : null;
  };
  const chaveDoMaterial = (i) => `material_${i}`;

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
      ...(mostrarInativos
        ? [
            { rotulo: 'Ativos', conta: { coluna: 'status', igual: 'Ativo' }, percentual: true },
            { rotulo: 'Inativos', conta: { coluna: 'status', igual: 'Inativo' }, percentual: true },
          ]
        : []),
      { rotulo: 'Com notebook', conta: { coluna: 'comNotebook', igual: SIM }, percentual: true },
      { rotulo: 'Sem turma', conta: { coluna: 'turma', igual: 'Sem turma' }, percentual: true },
      // os inativos não estão na lista: o número vem pronto (não é fórmula)
      ...(mostrarInativos ? [] : [{ rotulo: 'Inativos fora da lista', valor: inativosEscondidos }]),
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
    quadros: doAno.length
      ? [
          {
            titulo: `Materiais de ${ano}`,
            nota: 'Faltam = alunos ativos da lista que ainda não receberam o material (como na tela Entregas).',
            rotulo: 'Material',
            colunas: ['Receberam', 'Faltam'],
            percentual: '% receberam',
            linhas: doAno.map((m, i) => ({
              rotulo: m.nome,
              contas: [
                { coluna: chaveDoMaterial(i), igual: RECEBIDO },
                { coluna: chaveDoMaterial(i), igual: PENDENTE },
              ],
            })),
          },
        ]
      : [],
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
        titulo: 'Notebook',
        valor: (a) => {
          const emprestimo = emprestimoDoAluno.get(a.rm_aluno);
          return emprestimo ? `nº ${emprestimo.id_notebook}` : null;
        },
        largura: 11,
        pdf: 18,
      },
      {
        chave: 'comNotebook',
        titulo: 'Com notebook',
        valor: (a) => (emprestimoDoAluno.has(a.rm_aluno) ? SIM : NAO),
        largura: 11,
        pdf: false,
      },
      {
        titulo: 'Cadastrado em',
        valor: (a) => diaDeDataHora(a.criado_em),
        tipo: 'data',
        largura: 15,
        pdf: false,
      },
      // uma coluna por material do ano: Recebido / Pendente (só no Excel)
      ...doAno.map((m, i) => ({
        chave: chaveDoMaterial(i),
        titulo: m.nome,
        valor: (a) => situacaoNoMaterial(a, m),
        largura: 16,
        pdf: false,
      })),
    ],
  };
}
