import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';
import { CameraSlashIcon } from '@phosphor-icons/react/dist/csr/CameraSlash';

import { DataTable } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import NotebookDialog from './components/notebook-dialog';
import InativarNotebookDialog from './components/inativar-notebook-dialog';
import ReativarNotebookDialog from './components/reativar-notebook-dialog';
import ExcluirNotebookDialog from './components/excluir-notebook-dialog';
import BotaoVerHistorico from '@/components/botao-ver-historico';
import { usuarioEhMestre } from '@/lib/api';
import { VARIANTE_STATUS, descreverVideo, rotuloMotivo, rotuloStatus } from './notebooks-textos';

// Colunas da lista de notebooks, no mesmo modelo de alunos/columns.jsx.

const columnHelper = createColumnHelper();

const notebooksColumns = columnHelper.columns([
  // Larguras fixas só nas colunas curtas: o resto do espaço fica para Modelo,
  // Processador, Vídeo e Sistema (em tela estreita, eles cortam com "...").
  columnHelper.accessor('id_notebook', {
    header: 'Nº',
    meta: { className: 'w-14' },
  }),

  // A busca procura aqui: modelo + processador + vídeo + sistema + nº.
  columnHelper.accessor(
    (nb) =>
      `${nb.modelo} ${nb.processador} ${nb.placa_grafica} ${nb.sistema_operacional} ${nb.id_notebook}`,
    {
      id: 'modelo',
      header: 'Modelo',
      // Notebook cadastrado antes das fotos (item 25): ícone de "sem fotos".
      cell: ({ row }) => (
        <div className="flex min-w-0 items-center gap-1.5">
          {row.original.qtd_fotos === 0 && (
            <CameraSlashIcon
              className="size-4 shrink-0 text-muted-foreground"
              aria-label="Sem fotos do cadastro"
              role="img"
            >
              <title>Sem fotos do cadastro: adicione pelo Editar</title>
            </CameraSlashIcon>
          )}
          <span className="truncate font-medium">{row.original.modelo}</span>
        </div>
      ),
    },
  ),

  columnHelper.accessor('processador', {
    header: 'Processador',
  }),

  columnHelper.accessor('memoria_ram_gb', {
    header: 'RAM',
    meta: { className: 'w-20' },
    cell: ({ getValue }) => `${getValue()} GB`,
  }),

  columnHelper.accessor('armazenamento_gb', {
    header: 'Armazen.',
    meta: { className: 'w-24' },
    cell: ({ getValue }) => `${getValue()} GB`,
  }),

  columnHelper.accessor((nb) => descreverVideo(nb), {
    id: 'video',
    header: 'Vídeo',
  }),

  columnHelper.accessor('sistema_operacional', {
    header: 'Sistema',
  }),

  columnHelper.accessor('status', {
    header: 'Status',
    meta: { className: 'w-48' },
    // Inativo: etiqueta curta "Inativo" + o motivo ao lado (cortado com "..."
    // se não couber; a dica mostra o texto inteiro).
    cell: ({ row, getValue }) =>
      getValue() === 'INATIVO' ? (
        <div className="flex min-w-0 items-center gap-2">
          <Badge variant={VARIANTE_STATUS.INATIVO}>Inativo</Badge>
          <span className="truncate text-xs text-muted-foreground">
            {rotuloMotivo(row.original.motivo_inativacao)}
          </span>
        </div>
      ) : (
        <Badge variant={VARIANTE_STATUS[getValue()]}>{rotuloStatus(getValue())}</Badge>
      ),
  }),
]);

// Ações da linha: Reativar se inativo, senão Inativar. O Mestre vê também
// "Excluir de vez" nos inativos (item 16c), por isso a coluna é mais larga para ele.
function colunaAcoes(mestre) {
  return columnHelper.display({
    id: 'acoes',
    meta: { className: mestre ? 'w-36' : 'w-20' },
    cell: ({ row }) => (
      <div className="flex">
        <NotebookDialog notebook={row.original} />
        {mestre && <BotaoVerHistorico notebook={row.original.id_notebook} />}
        {row.original.status === 'INATIVO' ? (
          <>
            <ReativarNotebookDialog notebook={row.original} />
            {mestre && <ExcluirNotebookDialog notebook={row.original} />}
          </>
        ) : (
          <InativarNotebookDialog notebook={row.original} />
        )}
      </div>
    ),
  });
}

export default function NotebooksDataTable({
  notebooks,
  filterValue,
  sorting,
  onSortingChange,
  tabelaRef,
}) {
  const mestre = usuarioEhMestre();
  const colunas = useMemo(() => [...notebooksColumns, colunaAcoes(mestre)], [mestre]);
  return (
    <DataTable
      columns={colunas}
      data={notebooks}
      chaveLinhas="notebooks"
      filterValue={filterValue}
      filterColumn="modelo"
      sorting={sorting}
      onSortingChange={onSortingChange}
      tabelaRef={tabelaRef}
      cartao={CARTAO_NOTEBOOK}
    />
  );
}

// No celular (item 40): modelo e status no topo, a configuração no meio, os botões embaixo.
const CARTAO_NOTEBOOK = {
  titulo: 'modelo',
  selo: 'status',
  detalhes: [
    'id_notebook',
    'processador',
    'memoria_ram_gb',
    'armazenamento_gb',
    'video',
    'sistema_operacional',
  ],
  acoes: 'acoes',
};
