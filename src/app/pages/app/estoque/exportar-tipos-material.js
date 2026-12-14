import { descricaoDaExportacao } from '@/lib/exportar';
import { diaDeDataHora } from '@/lib/relatorio';
import { ORIGENS, rotuloOrigem } from '@/lib/remessas-textos';

// Item C: a lista de tipos de material como está na tela, em PDF e Excel
// (mesmo modelo do item 18a).

export const situacaoDoTipo = (material) => (material.ativo ? 'Ativo' : 'Inativo');

// inativosEscondidos: inativos que passariam pelos filtros, mas estão escondidos
export function relatorioTiposMaterial(
  materiais,
  { filtros, ordem, mostrarInativos, inativosEscondidos = 0 },
) {
  return {
    titulo: 'Tipos de material',
    descricao: descricaoDaExportacao('Estoque (aba Tipos de material)', ordem),
    arquivo: 'tipos_material',
    filtros,
    aba: 'Tipos de material',
    colunasFixas: 1, // Tipo de material
    resumo: [
      { rotulo: 'Tipos na lista', total: true },
      { rotulo: 'Ativos', conta: { coluna: 'situacao', igual: 'Ativo' }, percentual: true },
      mostrarInativos
        ? { rotulo: 'Inativos', conta: { coluna: 'situacao', igual: 'Inativo' }, percentual: true }
        : { rotulo: 'Inativos fora da lista', valor: inativosEscondidos },
    ],
    agrupamentos: [
      {
        titulo: 'Tipos por origem',
        coluna: 'origem',
        categorias: ORIGENS.map((o) => o.label),
        rotuloQuantidade: 'Tipos',
        extra: { titulo: 'Remessas', soma: 'remessas' },
      },
    ],
    vazio: 'Nenhum tipo de material com esses filtros.',
    linhas: materiais,
    colunas: [
      { titulo: 'Tipo de material', valor: (m) => m.nome, largura: 34 },
      {
        chave: 'origem',
        titulo: 'Origem',
        valor: (m) => rotuloOrigem(m.origem),
        largura: 12,
        pdf: 26,
      },
      {
        chave: 'remessas',
        titulo: 'Remessas',
        valor: (m) => m.qtd_remessas,
        tipo: 'numero',
        largura: 11,
        pdf: 24,
      },
      {
        chave: 'situacao',
        titulo: 'Status',
        valor: situacaoDoTipo,
        largura: 10,
        pdf: 22,
      },
      {
        titulo: 'Cadastrado em',
        valor: (m) => diaDeDataHora(m.criado_em),
        tipo: 'data',
        largura: 14,
        pdf: 30,
      },
    ],
  };
}
