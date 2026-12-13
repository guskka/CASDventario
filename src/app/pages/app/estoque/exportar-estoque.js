import { descricaoDaExportacao } from '@/lib/exportar';
import { rotuloOrigem, rotuloVolume } from '@/lib/remessas-textos';

// Item 18a: o estoque por material como está na tela, em PDF e Excel.
// Item 18b: no Excel, um gráfico com os itens disponíveis de cada material.

const ESGOTADO = 'Esgotado';
const situacaoDoMaterial = (g) => (g.qtd_disponivel > 0 ? 'Disponível' : ESGOTADO);

export function relatorioEstoque(grupos, { filtros, ordem }) {
  return {
    titulo: 'Estoque por material',
    descricao: descricaoDaExportacao('Estoque', ordem),
    arquivo: 'estoque_materiais',
    filtros,
    aba: 'Estoque',
    paisagem: true,
    colunasFixas: 1, // Material
    resumo: [
      // 4 cartões cabem numa fileira; "recebidos" (= entregues + disponíveis) fica na lista
      { rotulo: 'Materiais na lista', total: true },
      { rotulo: 'Itens entregues', soma: 'entregues' },
      { rotulo: 'Itens disponíveis', soma: 'disponiveis' },
      {
        rotulo: 'Materiais esgotados',
        conta: { coluna: 'situacao', igual: ESGOTADO },
        percentual: true,
        alerta: true,
      },
    ],
    graficos: [
      { titulo: 'Itens disponíveis por material', categorias: 'nome', valores: 'disponiveis' },
    ],
    destaque: {
      linha: (g) => g.qtd_disponivel === 0,
      legenda: 'Linhas em vermelho: materiais esgotados.',
    },
    vazio: 'Nenhum material com esses filtros.',
    linhas: grupos,
    colunas: [
      { titulo: 'Material', valor: (g) => g.material, largura: 32 },
      {
        titulo: 'Volume',
        valor: (g) => (g.volume_material ? rotuloVolume(g.volume_material) : 'Sem volume'),
        largura: 12,
        pdf: 24,
      },
      {
        titulo: 'Ano letivo',
        valor: (g) => g.ano_letivo_material,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 10,
        pdf: 20,
      },
      {
        chave: 'recebidos',
        titulo: 'Recebidos',
        valor: (g) => g.qtd_recebida,
        tipo: 'numero',
        largura: 11,
        pdf: 22,
      },
      {
        chave: 'entregues',
        titulo: 'Entregues',
        valor: (g) => g.qtd_entregue,
        tipo: 'numero',
        largura: 11,
        pdf: 22,
      },
      {
        chave: 'disponiveis',
        titulo: 'Disponíveis',
        valor: (g) => g.qtd_disponivel,
        tipo: 'numero',
        largura: 12,
        pdf: 24,
      },
      {
        chave: 'situacao',
        titulo: 'Situação',
        valor: situacaoDoMaterial,
        largura: 12,
        pdf: 22,
        destacar: true,
      },
      {
        titulo: 'Remessas',
        valor: (g) => g.remessas,
        tipo: 'numero',
        largura: 10,
        pdf: 20,
      },
      {
        titulo: 'Origens',
        valor: (g) => g.origens.map(rotuloOrigem).join(', '),
        largura: 16,
        pdf: 28,
      },
      // o nome inteiro (ex.: "Kit Poliedro Vol. 1 (2026)"), para o gráfico e para filtrar
      {
        chave: 'nome',
        titulo: 'Material, volume e ano',
        valor: (g) => g.nome,
        largura: 30,
        pdf: false,
      },
    ],
  };
}
