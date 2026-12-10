import { diaDeDataHora } from '@/lib/relatorio';
import { CURSOS, TURMAS, rotulo } from '../alunos/alunos-textos';

// Item 19b: relatório de entregas de UM material (botão "Relatório" da tela
// Entregas), em PDF e Excel. Quem já recebeu e quem ainda não recebeu, com os
// filtros, a busca e a aba (Todos / Pendentes / Recebidos) da lista.

export const RECEBIDO = 'Recebido';
export const PENDENTE = 'Pendente';
// as cores do Dashboard (--grafico-azul e --grafico-laranja do main.css)
const CORES_SITUACAO = { [RECEBIDO]: '#3193B4', [PENDENTE]: '#E7A22C' };

const plural = (n, um, varios) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`;
const turmaDoAluno = (aluno) => (aluno.turma ? rotulo(TURMAS, aluno.turma) : 'Sem turma');

// "Apostila Vol. 1 (2026)" -> "apostila_vol_1_2026" (para o nome do arquivo)
function nomeSemAcento(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
    .replace(/_+$/, '');
}

// "Estoque: 12 disponíveis de 50 recebidos; faltam 3 para atender todos os
// 15 alunos pendentes." (o mesmo aviso da tela)
function textoDoEstoque(material, totalPendentes) {
  const disponivel = material.qtd_disponivel;
  let texto = `Estoque: ${plural(disponivel, 'disponível', 'disponíveis')} de ${plural(
    material.qtd_recebida,
    'recebido',
    'recebidos',
  )}`;
  if (totalPendentes > disponivel) {
    texto +=
      disponivel === 0
        ? ' (esgotado)'
        : `; faltam ${totalPendentes - disponivel} para atender todos os ${totalPendentes} alunos pendentes`;
  }
  return `${texto}.`;
}

// Tabela "por curso" / "por turma": alunos, quantos receberam e a %.
const porCategoria = (titulo, coluna, categorias) => ({
  titulo,
  coluna,
  categorias,
  mostrarVazias: false,
  rotuloQuantidade: 'Alunos',
  percentualDoTotal: false,
  extra: { titulo: 'Receberam', conta: { coluna: 'situacao', igual: RECEBIDO }, percentual: true },
  grafico: false,
});

// alunos: a lista como está na tela; material: o da API (/entregas-kit/situacao);
// totalPendentes: de todos os alunos ativos, sem os filtros (para o estoque).
export function relatorioEntregas(alunos, { material, filtros, totalPendentes }) {
  return {
    titulo: `Entregas: ${material.nome}`,
    descricao:
      `Quem já recebeu e quem ainda não recebeu este material, entre os alunos ativos, ` +
      `em ordem de nome. ${textoDoEstoque(material, totalPendentes)}`,
    arquivo: `relatorio_entregas_${nomeSemAcento(material.nome) || 'material'}`,
    filtros,
    aba: 'Entregas',
    paisagem: true,
    colunasFixas: 2, // RM e Nome
    resumo: [
      { rotulo: 'Alunos na lista', total: true },
      { rotulo: 'Já receberam', conta: { coluna: 'situacao', igual: RECEBIDO }, percentual: true },
      { rotulo: 'Pendentes', conta: { coluna: 'situacao', igual: PENDENTE }, percentual: true },
      { rotulo: 'Disponíveis no estoque', valor: material.qtd_disponivel },
    ],
    agrupamentos: [
      {
        titulo: 'Alunos por situação',
        coluna: 'situacao',
        categorias: [RECEBIDO, PENDENTE],
        rotuloQuantidade: 'Alunos',
        grafico: { cores: CORES_SITUACAO },
      },
      porCategoria(
        'Entregas por curso',
        'curso',
        CURSOS.map((c) => c.label),
      ),
      porCategoria(
        'Entregas por turma',
        'turma',
        TURMAS.map((t) => t.label),
      ),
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
      { titulo: 'Email', valor: (a) => a.email, largura: 58, pdf: false },
      {
        chave: 'curso',
        titulo: 'Curso',
        valor: (a) => rotulo(CURSOS, a.curso),
        largura: 15,
        pdf: 27,
      },
      { chave: 'turma', titulo: 'Turma', valor: turmaDoAluno, largura: 11, pdf: 20 },
      {
        chave: 'situacao',
        titulo: 'Situação',
        valor: (a) => (a.entrega ? RECEBIDO : PENDENTE),
        largura: 12,
        pdf: 22,
      },
      {
        titulo: 'Recebido em',
        valor: (a) => diaDeDataHora(a.entrega?.data_entrega_kit),
        tipo: 'data',
        largura: 14,
        pdf: 24,
      },
      {
        titulo: 'Registrado por',
        valor: (a) => a.entrega?.registrado_por ?? null,
        largura: 30,
        pdf: 50,
      },
    ],
  };
}
