import { useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import BotaoExportar from '@/components/botao-exportar';
import FiltroSelect from '@/components/filtro-select';
import EmprestimosDataTable from '../columns';
import EmprestimoDetalhesDialog from './emprestimo-detalhes-dialog';
import { listarEmprestimos } from '@/lib/api';
import { EMPRESTIMOS_ALTERADOS } from '@/lib/eventos';
import { filtrosDaTela, ordemDaTela } from '@/lib/exportar';
import { diaDeData, diaDeDataHora } from '@/lib/relatorio';
import { selecaoDaTela } from '@/lib/relatorio-escolhas';
import { CURSOS } from '@/lib/alunos-textos';
import { SITUACOES } from '../emprestimos-textos';
import { relatorioListaEmprestimos } from '../relatorio-emprestimos';

// Lista de empréstimos de notebook: mesmo modelo das outras listas.

const ORDER_BY = [
  { label: 'Emprestado em', value: 'data_entrega' },
  { label: 'Devolver até', value: 'previsao_devolucao' },
  { label: 'Aluno', value: 'aluno' },
];

const TODAS = 'TODAS';
const FILTRO_SITUACAO = [
  { label: 'Todas as situações', value: TODAS },
  ...SITUACOES.map(({ label, value }) => ({ label, value })),
];

export default function EmprestimosSection() {
  const [emprestimos, setEmprestimos] = useState([]);
  const [busca, setBusca] = useState('');
  const [sorted, setSorted] = useState([{ id: 'data_entrega', desc: true }]);
  const [filtroSituacao, setFiltroSituacao] = useState(TODAS);
  const [aberto, setAberto] = useState(null); // empréstimo clicado (detalhes)
  const [erro, setErro] = useState('');
  const tabelaRef = useRef(null); // as linhas da tela, para o Exportar

  useEffect(() => {
    function carregar() {
      listarEmprestimos()
        .then((data) => {
          setEmprestimos(data);
          setErro('');
        })
        .catch((error) => setErro(error.message));
    }

    carregar();
    window.addEventListener(EMPRESTIMOS_ALTERADOS, carregar);
    return () => window.removeEventListener(EMPRESTIMOS_ALTERADOS, carregar);
  }, []);

  const filtrados = useMemo(
    () => emprestimos.filter((e) => filtroSituacao === TODAS || e.situacao === filtroSituacao),
    [emprestimos, filtroSituacao],
  );

  const contar = (valor) => emprestimos.filter((e) => e.situacao === valor).length;

  // Item 18a: o que está na tela (busca, filtro e ordem), de todas as páginas.
  function montarRelatorio() {
    return relatorioListaEmprestimos(tabelaRef.current?.linhasDaTela() ?? [], {
      filtros: filtrosDaTela({
        filtros: [
          { rotulo: 'Situação', valor: filtroSituacao, opcoes: FILTRO_SITUACAO, todos: TODAS },
        ],
        busca,
      }),
      ordem: ordemDaTela(ORDER_BY, sorted),
    });
  }

  // Item 18c: a janela "Gerar relatório" (formato em lib/relatorio-escolhas.js),
  // começando com os filtros da tela. Tem também o curso do aluno e 3 datas
  // para o período.
  const janela = {
    tela: 'Empréstimos',
    linhas: emprestimos,
    tabelaRef,
    filtros: [
      {
        id: 'situacao',
        rotulo: 'Situação',
        opcoes: FILTRO_SITUACAO.filter((o) => o.value !== TODAS),
        valor: (e) => e.situacao,
        inicial: selecaoDaTela(filtroSituacao, TODAS),
      },
      {
        id: 'curso',
        rotulo: 'Curso do aluno',
        opcoes: CURSOS,
        valor: (e) => e.aluno_detalhes?.curso ?? null,
      },
    ],
    busca: {
      texto: busca,
      dica: 'aluno, RM ou notebook',
      sugestoes: (e) => [
        { texto: e.aluno, detalhe: `RM ${e.rm_aluno}` },
        { texto: e.notebook, detalhe: 'notebook' },
      ],
    },
    periodo: [
      { value: 'data_entrega', label: 'Emprestado em', dia: (e) => diaDeDataHora(e.data_entrega) },
      {
        value: 'previsao_devolucao',
        label: 'Devolver até',
        dia: (e) => diaDeData(e.previsao_devolucao),
      },
      {
        value: 'data_devolucao',
        label: 'Devolvido em',
        dia: (e) => diaDeDataHora(e.data_devolucao),
      },
    ],
    ordens: ORDER_BY,
    ordemInicial: sorted[0],
    montar: (linhas, opcoes) => relatorioListaEmprestimos(linhas, opcoes),
  };

  const handleOrderByChange = (columnId) => {
    if (columnId) {
      setSorted(([atual]) => [{ id: columnId, desc: atual?.desc ?? false }]);
    }
  };
  const inverterOrdem = () => setSorted(([atual]) => [{ id: atual.id, desc: !atual.desc }]);

  return (
    <div className="rounded-md border-2">
      <div className="flex items-center justify-between rounded-t-md px-4 w-full h-16 bg-card max-md:h-auto max-md:flex-col max-md:items-stretch max-md:gap-2 max-md:py-3">
        <h4 className="font-semibold text-lg">Empréstimos</h4>

        <div className="flex gap-2 max-md:w-full">
          <FiltroSelect
            items={ORDER_BY}
            value={sorted[0]?.id}
            onValueChange={handleOrderByChange}
            dica="Ordenar por"
          />
          <BotaoDirecaoOrdem desc={sorted[0]?.desc} onToggle={inverterOrdem} />
          <InputGroup className="ml-2 max-md:ml-0 max-md:min-w-0 max-md:flex-1">
            <InputGroupInput
              placeholder="Buscar por aluno, RM ou notebook..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            <InputGroupAddon>
              <MagnifyingGlassIcon />
            </InputGroupAddon>
          </InputGroup>
        </div>
      </div>

      <div className="p-4 w-full space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Filtrar:</span>
          <FiltroSelect
            items={FILTRO_SITUACAO}
            value={filtroSituacao}
            onValueChange={setFiltroSituacao}
            dica="Situação"
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {contar('EM_ANDAMENTO')} em andamento · {contar('ATRASADO')} atrasado(s) ·{' '}
            {contar('DEVOLVIDO')} devolvido(s)
          </span>
          <BotaoExportar montarRelatorio={montarRelatorio} janela={janela} />
        </div>

        {erro && (
          <p className="text-sm text-destructive">
            Não foi possível carregar os empréstimos: {erro}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          Clique num empréstimo para ver o checklist do notebook.
        </p>
        <EmprestimosDataTable
          emprestimos={filtrados}
          filterValue={busca}
          sorting={sorted}
          onSortingChange={setSorted}
          onRowClick={setAberto}
          tabelaRef={tabelaRef}
        />
      </div>
      <EmprestimoDetalhesDialog emprestimo={aberto} onFechar={() => setAberto(null)} />
    </div>
  );
}
