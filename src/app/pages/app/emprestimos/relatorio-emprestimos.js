import { diaDeData, diaDeDataHora } from '@/lib/relatorio';
import { CURSOS, TURMAS, rotulo } from '../alunos/alunos-textos';
import { diasParaDevolver, textoPrazo } from './emprestimos-textos';

// Item 19a: "Quem está com cada notebook". Todos os empréstimos em aberto
// (em andamento e atrasados), sem depender dos filtros da tela, com os
// atrasados em destaque. Sai em PDF e em Excel (lib/relatorio.js).

const primeiraMaiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1);

export function relatorioQuemEstaComNotebook(emprestimos) {
  const abertos = emprestimos
    .filter((e) => e.situacao !== 'DEVOLVIDO')
    .map((e) => ({ ...e, dias: diasParaDevolver(e.previsao_devolucao) }))
    // do mais atrasado para o que vence por último
    .sort((a, b) => a.dias - b.dias || a.aluno.localeCompare(b.aluno, 'pt-BR'));

  const atrasados = abertos.filter((e) => e.dias < 0).length;
  const vencendo = abertos.filter((e) => e.dias >= 0 && e.dias <= 7).length;

  return {
    titulo: 'Quem está com cada notebook',
    descricao:
      'Todos os empréstimos em aberto, do mais atrasado para o que vence por último.',
    arquivo: 'quem-esta-com-cada-notebook',
    aba: 'Empréstimos em aberto',
    paisagem: true,
    resumo: [
      { rotulo: 'Notebooks emprestados', valor: abertos.length },
      { rotulo: 'Atrasados', valor: atrasados },
      { rotulo: 'Vencem em até 7 dias', valor: vencendo },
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
      {
        titulo: 'Situação',
        valor: (e) => primeiraMaiuscula(textoPrazo(e.dias)),
        largura: 20,
        pdf: 33,
        destacar: true,
      },
      {
        titulo: 'Dias de atraso',
        valor: (e) => (e.dias < 0 ? -e.dias : null),
        tipo: 'numero',
        largura: 10,
        pdf: false,
      },
      { titulo: 'Registrado por', valor: (e) => e.registrado_por, largura: 24, pdf: false },
    ],
  };
}
