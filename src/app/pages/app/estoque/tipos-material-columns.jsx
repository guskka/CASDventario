import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';

import { DataTable } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import TipoMaterialDialog from './components/tipo-material-dialog';
import SituacaoTipoDialog from './components/situacao-tipo-dialog';
import ExcluirTipoDialog from './components/excluir-tipo-dialog';
import { usuarioEhMestre } from '@/lib/api';
import { rotuloOrigem } from '@/lib/remessas-textos';
import { situacaoDoTipo } from './exportar-tipos-material';

// Item C: colunas da aba "Tipos de material" do Estoque, no mesmo modelo da
// lista de alunos.

const columnHelper = createColumnHelper();

const tiposColumns = columnHelper.columns([
  // A busca procura aqui.
  columnHelper.accessor('nome', {
    header: 'Tipo de material',
    cell: ({ getValue }) => <span className="font-medium">{getValue()}</span>,
  }),

  columnHelper.accessor((material) => rotuloOrigem(material.origem), {
    id: 'origem',
    header: 'Origem',
    meta: { className: 'w-32' },
  }),

  columnHelper.accessor('qtd_remessas', {
    header: 'Remessas',
    meta: { className: 'w-28' },
    cell: ({ getValue }) => getValue() || 'Nenhuma',
  }),

  columnHelper.accessor(situacaoDoTipo, {
    id: 'situacao',
    header: 'Status',
    meta: { className: 'w-28' },
    cell: ({ row, getValue }) => (
      <Badge variant={row.original.ativo ? 'default' : 'muted'}>{getValue()}</Badge>
    ),
  }),
]);

// Ações da linha: Editar e um botão só para a situação (Inativar se ativo,
// senão Reativar). O Mestre vê também "Excluir de vez" nos inativos, por
// isso a coluna é mais larga para ele.
function colunaAcoes(mestre) {
  return columnHelper.display({
    id: 'acoes',
    meta: { className: mestre ? 'w-32' : 'w-24' },
    cell: ({ row }) => (
      <div className="flex">
        <TipoMaterialDialog material={row.original} />
        <SituacaoTipoDialog material={row.original} />
        {mestre && !row.original.ativo && <ExcluirTipoDialog material={row.original} />}
      </div>
    ),
  });
}

export default function TiposMaterialDataTable({
  materiais,
  filterValue,
  sorting,
  onSortingChange,
  tabelaRef,
}) {
  const mestre = usuarioEhMestre();
  const colunas = useMemo(() => [...tiposColumns, colunaAcoes(mestre)], [mestre]);
  return (
    <DataTable
      columns={colunas}
      data={materiais}
      chaveLinhas="tipos-material"
      filterValue={filterValue}
      filterColumn="nome"
      sorting={sorting}
      onSortingChange={onSortingChange}
      tabelaRef={tabelaRef}
      cartao={CARTAO_TIPO}
    />
  );
}

// No celular (item 40): o tipo e o status no topo.
const CARTAO_TIPO = {
  titulo: 'nome',
  selo: 'situacao',
  detalhes: ['origem', 'qtd_remessas'],
  acoes: 'acoes',
};
