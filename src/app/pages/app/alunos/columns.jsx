import { useMemo } from 'react';
import { createColumnHelper } from '@tanstack/react-table';

import { DataTable } from '@/components/data-table';
import { Badge } from '@/components/ui/badge';
import AlunoDialog from './components/aluno-dialog';
import InativarAlunoDialog from './components/inativar-aluno-dialog';
import ReativarAlunoDialog from './components/reativar-aluno-dialog';
import ExcluirAlunoDialog from './components/excluir-aluno-dialog';
import BotaoVerHistorico from '@/components/botao-ver-historico';
import { usuarioEhMestre } from '@/lib/api';
import { CURSOS, STATUS_ALUNO, VARIANTE_STATUS, rotulo } from '@/lib/alunos-textos';

// Colunas da lista de alunos, no mesmo modelo de user-management/columns.jsx.

const columnHelper = createColumnHelper();

const alunosColumns = columnHelper.columns([
  columnHelper.accessor('rm_aluno', {
    header: 'RM',
    meta: { className: 'w-28' },
  }),

  // A busca procura aqui: nome + RM + email. A célula mostra só o nome.
  columnHelper.accessor((aluno) => `${aluno.nome_completo} ${aluno.rm_aluno} ${aluno.email}`, {
    id: 'nome',
    header: 'Nome',
    cell: ({ row }) => {
      const nome = row.original.nome_completo;
      const avatarUrl = `https://api.dicebear.com/10.x/shadows/svg?seed=${encodeURIComponent(nome)}`;
      return (
        <div className="flex items-center gap-4">
          <img className="w-8 h-8 rounded-full" src={avatarUrl} alt={`Avatar de ${nome}`} />
          <p className="truncate">{nome}</p>
        </div>
      );
    },
  }),

  columnHelper.accessor('email', {
    header: 'Email',
  }),

  // Aluno sem turma (null no banco) vira texto vazio para ordenar sem erro.
  columnHelper.accessor((aluno) => aluno.turma ?? '', {
    id: 'turma',
    header: 'Turma',
    meta: { className: 'w-24' },
    cell: ({ getValue }) => getValue() || '—',
  }),

  columnHelper.accessor('curso', {
    header: 'Curso',
    meta: { className: 'w-36' },
    cell: ({ getValue }) => rotulo(CURSOS, getValue()),
  }),

  columnHelper.accessor('status', {
    header: 'Status',
    meta: { className: 'w-28' },
    cell: ({ getValue }) => (
      <Badge variant={VARIANTE_STATUS[getValue()]}>{rotulo(STATUS_ALUNO, getValue())}</Badge>
    ),
  }),
]);

// Ações da linha. Um botão só para o status (item 30): Reativar se inativo,
// senão Inativar. O Mestre vê também "Excluir de vez" nos inativos (item 16c),
// por isso a coluna é mais larga para ele.
function colunaAcoes(mestre) {
  return columnHelper.display({
    id: 'acoes',
    meta: { className: mestre ? 'w-40' : 'w-24' },
    cell: ({ row }) => (
      <div className="flex">
        <AlunoDialog aluno={row.original} />
        {mestre && (
          <BotaoVerHistorico aluno={row.original.rm_aluno} nome={row.original.nome_completo} />
        )}
        {row.original.status === 'INATIVO' ? (
          <>
            <ReativarAlunoDialog aluno={row.original} />
            {mestre && <ExcluirAlunoDialog aluno={row.original} />}
          </>
        ) : (
          <InativarAlunoDialog aluno={row.original} />
        )}
      </div>
    ),
  });
}

export default function AlunosDataTable({
  alunos,
  filterValue,
  sorting,
  onSortingChange,
  tabelaRef,
}) {
  const mestre = usuarioEhMestre();
  const colunas = useMemo(() => [...alunosColumns, colunaAcoes(mestre)], [mestre]);
  return (
    <DataTable
      columns={colunas}
      data={alunos}
      chaveLinhas="alunos"
      filterValue={filterValue}
      filterColumn="nome"
      sorting={sorting}
      onSortingChange={onSortingChange}
      tabelaRef={tabelaRef}
      cartao={CARTAO_ALUNO}
    />
  );
}

// No celular (item 40): nome e status no topo, os dados no meio, os botões embaixo.
const CARTAO_ALUNO = {
  titulo: 'nome',
  selo: 'status',
  detalhes: ['rm_aluno', 'turma', 'curso', 'email'],
  acoes: 'acoes',
};
