'use client';

import * as React from 'react';
import { useTable } from '@tanstack/react-table';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import DicaTextoCortado from '@/components/dica-texto-cortado';
import { useIsMobile } from '@/hooks/use-mobile';
import { features } from './data-table-features';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';

import { lerLinhasSalvas, OPCOES_LINHAS, salvarLinhas } from '@/lib/linhas-por-pagina';

// cartao (opcional, item 40): no celular (tela com menos de 768 px), cada linha
// vira um cartão em vez de uma linha da tabela. Diz quais colunas vão onde:
// { titulo, selo?, marcar?, detalhes: [ids], acoes? }. Cada pedaço é desenhado
// pela própria coluna (o mesmo que aparece na tabela); nos detalhes, o título
// da coluna aparece ao lado do valor.
// filterColumn: id da coluna usada pela busca (padrão "name").
// onRowClick (opcional): função chamada com os dados da linha clicada.
// manterPagina (opcional): não volta para a página 1 quando os dados recarregam
// (ex.: marcar um aluno na página 3 da tela de entregas).
// pageSize: linhas por página até a pessoa escolher outra quantidade.
// chaveLinhas: nome da lista, para lembrar a escolha de "Linhas por página".
// tabelaRef (opcional): useRef() que recebe { linhasDaTela() }, as linhas como
// estão na tela (busca, filtros e ordem), de todas as páginas. É o que o botão
// "Exportar" leva para o arquivo (item 18a). E passamNaBusca(linhas), para
// contar no resumo os inativos escondidos que a busca acharia (item 18b).
// Item 18c: passamNaBusca(linhas, texto) usa outro texto (o da janela "Gerar
// relatório"), e valorDaColuna(id) dá o valor que a tabela usa para ordenar.
// paginacao (opcional): páginas feitas pela API (aba Logs, item 22b):
// { pagina (a partir de 1), porPagina, total, aoMudar({ pagina, porPagina }) }.
// Aí `data` já é só a página atual, e a tabela não ordena nem busca sozinha.
// Item 38: a busca é aplicada com prioridade baixa (useDeferredValue). A letra
// digitada aparece na hora; a tabela (memorizada) é refiltrada logo depois, e
// quem digita rápido não espera a tabela a cada tecla.
export function DataTable({ filterValue = '', ...props }) {
  const filtroAdiado = React.useDeferredValue(filterValue);
  return <TabelaDeDados {...props} filterValue={filtroAdiado} />;
}

const TabelaDeDados = React.memo(function TabelaDeDados({
  columns,
  data,
  pageSize = 20,
  chaveLinhas,
  filterValue,
  filterColumn = 'name',
  sorting,
  onSortingChange,
  onRowClick,
  manterPagina = false,
  tabelaRef,
  paginacao,
  cartao,
}) {
  const celular = useIsMobile();
  const [linhasIniciais] = React.useState(() => lerLinhasSalvas(chaveLinhas) ?? pageSize);
  const servidor = Boolean(paginacao);

  // A busca entra no estado da tabela: um desenho por mudança (antes, um
  // useEffect aplicava o filtro depois, e a tabela era desenhada duas vezes).
  const columnFilters = React.useMemo(
    () => (filterValue ? [{ id: filterColumn, value: filterValue }] : []),
    [filterValue, filterColumn],
  );

  const table = useTable({
    features,
    data,
    columns,
    // A busca sempre procura o texto digitado dentro da coluna (sem diferenciar
    // maiúsculas). Fixar isso evita o aviso "filterFn ... is not registered"
    // que aparecia enquanto a tabela ainda estava vazia (carregando).
    defaultColumn: { filterFn: 'includesString' },
    autoResetPageIndex: manterPagina || servidor ? false : undefined,
    initialState: {
      pagination: {
        pageSize: linhasIniciais,
      },
    },
    state: {
      sorting,
      columnFilters,
      ...(servidor && {
        pagination: { pageIndex: paginacao.pagina - 1, pageSize: paginacao.porPagina },
      }),
    },
    onSortingChange,
    ...(servidor && {
      manualPagination: true,
      manualSorting: true,
      manualFiltering: true,
      rowCount: paginacao.total,
      onPaginationChange: (mudanca) => {
        const atual = { pageIndex: paginacao.pagina - 1, pageSize: paginacao.porPagina };
        const nova = typeof mudanca === 'function' ? mudanca(atual) : mudanca;
        paginacao.aoMudar({ pagina: nova.pageIndex + 1, porPagina: nova.pageSize });
      },
    }),
  });

  React.useImperativeHandle(
    tabelaRef,
    () => ({
      // antes de dividir em páginas = depois da busca, dos filtros e da ordem
      linhasDaTela: () => table.getPrePaginatedRowModel().rows.map((linha) => linha.original),
      // Quais destas linhas, de fora da tabela (ex.: os inativos escondidos),
      // passariam pela busca da tela. Mesma regra da busca: o texto digitado
      // dentro do valor da coluna, sem diferenciar maiúsculas (item 18b).
      passamNaBusca: (linhas, texto = filterValue) => {
        const termo = texto ? String(texto).toLowerCase() : '';
        if (!termo) return linhas;
        const coluna = table.getColumn(filterColumn);
        return linhas.filter((linha, i) =>
          String(coluna.accessorFn(linha, i) ?? '').toLowerCase().includes(termo),
        );
      },
      valorDaColuna: (id) => {
        const coluna = table.getColumn(id);
        return (linha) => coluna.accessorFn(linha, 0);
      },
    }),
    [table, filterValue, filterColumn],
  );

  // Se a página atual deixou de existir (a lista diminuiu), vai para a última.
  const totalPaginas = table.getPageCount();
  const paginaAtual = table.state.pagination.pageIndex;
  React.useEffect(() => {
    if (totalPaginas > 0 && paginaAtual >= totalPaginas) {
      table.setPageIndex(totalPaginas - 1);
    }
  }, [totalPaginas, paginaAtual, table]);

  const linhasPorPagina = table.state.pagination.pageSize;
  function mudarLinhas(n) {
    // setPageSize mantém à vista a linha que estava no topo da página.
    table.setPageSize(n);
    salvarLinhas(chaveLinhas, n);
  }

  return (
    <div className='flex flex-col gap-4'>
      {cartao && celular ? (
        <Cartoes table={table} cartao={cartao} onRowClick={onRowClick} />
      ) : (
        <DicaTextoCortado className="overflow-hidden rounded-md border">
          <Table className="table-fixed w-full">
            <TableHeader className="bg-card">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const customClass =
                      header.column.columnDef.meta?.className || '';
                    // truncate: título que não cabe é cortado com "..." (e a
                    // dica mostra o nome inteiro), em vez de invadir a coluna vizinha.
                    return (
                      <TableHead
                        className={`font-bold select-none truncate ${customClass}`}
                        key={header.id}
                      >
                        {header.isPlaceholder ? null : (
                          <table.FlexRender header={header} />
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    data-state={row.getIsSelected() && 'selected'}
                    className={onRowClick ? 'cursor-pointer' : undefined}
                    onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  >
                    {row.getVisibleCells().map((cell) => {
                      const customClass =
                        cell.column.columnDef.meta?.className || '';
                      return (
                        <TableCell
                          className={`truncate min-w-0 ${customClass}`}
                          key={cell.id}
                        >
                          <table.FlexRender cell={cell} />
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-24 text-center"
                  >
                    Sem resultados.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </DicaTextoCortado>
      )}
      <div className="flex flex-wrap items-center justify-end gap-x-6 gap-y-2">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Linhas por página</span>
          <Select items={OPCOES_LINHAS} value={linhasPorPagina} onValueChange={mudarLinhas}>
            <SelectTrigger size="sm" aria-label="Linhas por página">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {OPCOES_LINHAS.map((opcao) => (
                  <SelectItem key={opcao.value} value={opcao.value}>
                    {opcao.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size='icon'
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Página anterior"
          >
            <CaretLeftIcon />
          </Button>
          <p>
            Página {table.state.pagination.pageIndex + 1} de{' '}
            {Math.max(1, table.getPageCount())}
          </p>
          <Button
            variant="ghost"
            size='icon'
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Próxima página"
          >
            <CaretRightIcon />
          </Button>
        </div>
      </div>
    </div>
  );
});

// Item 40: as linhas como cartões, para o celular (veja "cartao" lá em cima).
function Cartoes({ table, cartao, onRowClick }) {
  const linhas = table.getRowModel().rows;
  if (!linhas.length) {
    return <p className="rounded-md border py-8 text-center text-sm">Sem resultados.</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {linhas.map((row) => {
        const celulas = Object.fromEntries(row.getVisibleCells().map((c) => [c.column.id, c]));
        const desenhar = (id) => (celulas[id] ? <table.FlexRender cell={celulas[id]} /> : null);
        const rotulo = (id) => {
          const titulo = celulas[id]?.column.columnDef.header;
          return typeof titulo === 'string' ? titulo : id;
        };
        return (
          <li
            key={row.id}
            className={`space-y-2 rounded-md border bg-card p-3 ${onRowClick ? 'cursor-pointer' : ''}`}
            onClick={onRowClick ? () => onRowClick(row.original) : undefined}
          >
            <div className="flex items-start gap-3">
              {cartao.marcar && <div className="pt-0.5">{desenhar(cartao.marcar)}</div>}
              {/* no título, o texto que a tabela corta ("...") quebra em mais linhas */}
              <div className="min-w-0 flex-1 font-medium [&_.truncate]:whitespace-normal">
                {desenhar(cartao.titulo)}
              </div>
              {cartao.selo && <div className="shrink-0">{desenhar(cartao.selo)}</div>}
            </div>
            {cartao.detalhes?.length > 0 && (
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                {cartao.detalhes.map((id) => (
                  <React.Fragment key={id}>
                    <dt className="text-muted-foreground">{rotulo(id)}</dt>
                    <dd className="min-w-0 truncate">{desenhar(id)}</dd>
                  </React.Fragment>
                ))}
              </dl>
            )}
            {cartao.acoes && (
              <div className="flex justify-end border-t pt-2">{desenhar(cartao.acoes)}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
