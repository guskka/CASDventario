import { descricaoDaExportacao } from '@/lib/exportar';
import { diaDeData } from '@/lib/relatorio';
import { ORIGENS, rotuloOrigem } from '@/lib/remessas-textos';

// Item 18a: a lista de remessas como está na tela, em PDF e Excel.

export function relatorioListaRemessas(remessas, { filtros, ordem }) {
  return {
    titulo: 'Lista de remessas',
    descricao: descricaoDaExportacao('Remessas', ordem),
    arquivo: 'lista_remessas',
    filtros,
    aba: 'Remessas',
    paisagem: true,
    colunasFixas: 2, // Nº e Recebida em
    resumo: [
      { rotulo: 'Remessas na lista', total: true },
      { rotulo: 'Itens recebidos', soma: 'recebidos' },
      { rotulo: 'Itens entregues', soma: 'entregues' },
      { rotulo: 'Itens disponíveis', soma: 'disponiveis' },
    ],
    agrupamentos: [
      {
        titulo: 'Remessas por origem',
        coluna: 'origem',
        categorias: ORIGENS.map((o) => o.label),
        rotuloQuantidade: 'Remessas',
        // item 18b: quantos itens chegaram de cada origem
        extra: { titulo: 'Itens recebidos', soma: 'recebidos' },
      },
    ],
    vazio: 'Nenhuma remessa com esses filtros.',
    linhas: remessas,
    colunas: [
      {
        titulo: 'Nº',
        valor: (r) => r.id_remessa,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 7,
        pdf: 11,
      },
      {
        titulo: 'Recebida em',
        valor: (r) => diaDeData(r.data_recebimento),
        tipo: 'data',
        largura: 14,
        pdf: 24,
      },
      {
        chave: 'origem',
        titulo: 'Origem',
        valor: (r) => rotuloOrigem(r.origem),
        largura: 11,
        pdf: 20,
      },
      { titulo: 'Descrição', valor: (r) => r.descricao, largura: 30 },
      { titulo: 'Materiais', valor: (r) => r.materiais_resumo, largura: 60 },
      {
        titulo: 'Tipos de material',
        valor: (r) => r.itens?.length ?? null,
        tipo: 'numero',
        largura: 11,
        pdf: false,
      },
      {
        chave: 'recebidos',
        titulo: 'Recebidos',
        valor: (r) => r.total_recebido,
        tipo: 'numero',
        largura: 11,
        pdf: 22,
      },
      {
        chave: 'entregues',
        titulo: 'Entregues',
        valor: (r) => r.total_recebido - r.total_disponivel,
        tipo: 'numero',
        largura: 11,
        pdf: 22,
      },
      {
        chave: 'disponiveis',
        titulo: 'Disponíveis',
        valor: (r) => r.total_disponivel,
        tipo: 'numero',
        largura: 12,
        pdf: 24,
      },
    ],
  };
}
