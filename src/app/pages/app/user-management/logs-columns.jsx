import { createColumnHelper } from '@tanstack/react-table';
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye';

import { DataTable } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import { ACOES } from './log-textos';

// Colunas da aba "Logs" (histórico de alterações), no mesmo modelo de columns.jsx.
// Clicar numa linha abre a janela de detalhes (components/log-detalhes-dialog.jsx).

const columnHelper = createColumnHelper();

const logsColumns = columnHelper.columns([
  columnHelper.accessor('criado_em', {
    header: 'Data e hora',
    meta: { className: 'w-44' },
    cell: ({ getValue }) => new Date(getValue()).toLocaleString('pt-BR'),
  }),

  columnHelper.accessor('nome_usuario', {
    header: 'Quem',
    meta: { className: 'w-1/5' },
    cell: ({ getValue }) => {
      const nome = getValue();
      const avatarUrl = `https://api.dicebear.com/10.x/shadows/svg?seed=${encodeURIComponent(nome)}`;

      return (
        <div className="flex items-center gap-4">
          <img className="w-8 h-8 rounded-full" src={avatarUrl} alt={`Avatar de ${nome}`} />
          <p className="truncate">{nome}</p>
        </div>
      );
    },
  }),

  columnHelper.accessor('acao', {
    header: 'Ação',
    meta: { className: 'w-40' },
    cell: ({ getValue }) => {
      const acao = ACOES[getValue()] ?? { label: getValue(), variant: 'outline' };
      return <Badge variant={acao.variant}>{acao.label}</Badge>;
    },
  }),

  // Mensagem curta; os detalhes completos ficam na janela. A busca (feita
  // pela API) procura no nome de quem fez e nesta descrição.
  columnHelper.accessor('descricao', {
    header: 'O que aconteceu',
  }),

  columnHelper.display({
    id: 'ver',
    meta: { className: 'w-12' },
    cell: () => (
      <EyeIcon className="text-muted-foreground" aria-label="Ver detalhes" />
    ),
  }),
]);

// logs: só a página atual; paginacao: { pagina, porPagina, total, aoMudar }
// (as páginas, a busca e a ordem são feitas pela API: itens 22a e 22b).
export default function LogsDataTable({ logs, sorting, onRowClick, paginacao }) {
  return (
    <DataTable
      columns={logsColumns}
      data={logs}
      chaveLinhas="logs"
      sorting={sorting}
      onSortingChange={nadaAFazer}
      onRowClick={onRowClick}
      paginacao={paginacao}
      cartao={CARTAO_LOG}
    />
  );
}

const nadaAFazer = () => {};

// No celular (item 40): o que aconteceu no topo, com a ação ao lado; quando e quem embaixo.
const CARTAO_LOG = {
  titulo: 'descricao',
  selo: 'acao',
  detalhes: ['criado_em', 'nome_usuario'],
  acoes: 'ver',
};
