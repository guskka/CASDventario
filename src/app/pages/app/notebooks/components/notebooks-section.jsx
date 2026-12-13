import { useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import BotaoExportar from '@/components/botao-exportar';
import BotaoMostrarInativos from '@/components/botao-mostrar-inativos';
import FiltroSelect from '@/components/filtro-select';
import NotebooksDataTable from '../columns';
import { listarNotebooks } from '@/lib/api';
import { NOTEBOOKS_ALTERADOS } from '@/lib/eventos';
import { filtrosDaTela, ordemDaTela } from '@/lib/exportar';
import { diaDeDataHora } from '@/lib/relatorio';
import { selecaoDaTela } from '@/lib/relatorio-escolhas';
import { relatorioListaNotebooks } from '../exportar-notebooks';
import { STATUS_NOTEBOOK } from '../notebooks-textos';

// Lista de notebooks: mesmo modelo da lista de alunos, com filtro de status.

const ORDER_BY = [
  { label: 'Nº', value: 'id_notebook' },
  { label: 'Modelo', value: 'modelo' },
  { label: 'RAM', value: 'memoria_ram_gb' },
  { label: 'Armazenamento', value: 'armazenamento_gb' },
];

const TODOS = 'TODOS';
const FILTRO_STATUS = [{ label: 'Todos os status', value: TODOS }, ...STATUS_NOTEBOOK];
// Com os inativos escondidos, o filtro de status não oferece "Inativo".
const FILTRO_STATUS_SEM_INATIVO = FILTRO_STATUS.filter((opcao) => opcao.value !== 'INATIVO');

export default function NotebooksSection() {
  const [notebooks, setNotebooks] = useState([]);
  const [busca, setBusca] = useState('');
  const [sorted, setSorted] = useState([{ id: 'id_notebook', desc: false }]);
  const [status, setStatus] = useState(TODOS);
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [erro, setErro] = useState('');
  const tabelaRef = useRef(null); // as linhas da tela, para o Exportar

  useEffect(() => {
    function carregar() {
      listarNotebooks()
        .then((data) => {
          setNotebooks(data);
          setErro('');
        })
        .catch((error) => setErro(error.message));
    }

    carregar();

    // Recarrega depois de cadastrar, editar, inativar ou reativar um notebook.
    window.addEventListener(NOTEBOOKS_ALTERADOS, carregar);
    return () => window.removeEventListener(NOTEBOOKS_ALTERADOS, carregar);
  }, []);

  // Os inativos (fora de uso) ficam escondidos até "Mostrar inativos" ser ligado.
  const notebooksFiltrados = useMemo(
    () =>
      notebooks.filter(
        (nb) =>
          (mostrarInativos || nb.status !== 'INATIVO') &&
          (status === TODOS || nb.status === status),
      ),
    [notebooks, status, mostrarInativos],
  );

  function alternarInativos() {
    // Ao esconder os inativos, o filtro "Inativo" deixa de fazer sentido.
    if (mostrarInativos && status === 'INATIVO') setStatus(TODOS);
    setMostrarInativos(!mostrarInativos);
  }

  // Resumo do topo: quantos há em cada status.
  const contagem = useMemo(() => {
    const porStatus = { DISPONIVEL: 0, INDISPONIVEL: 0, MANUTENCAO: 0, INATIVO: 0 };
    notebooks.forEach((nb) => {
      porStatus[nb.status] = (porStatus[nb.status] ?? 0) + 1;
    });
    return porStatus;
  }, [notebooks]);

  // Item 18a: o que está na tela (busca, filtro e ordem), de todas as páginas.
  // Item 18b: o resumo conta também os inativos escondidos que passariam pelo
  // filtro de status e pela busca.
  function montarRelatorio() {
    const tabela = tabelaRef.current;
    const escondidos =
      mostrarInativos || status !== TODOS ? [] : notebooks.filter((nb) => nb.status === 'INATIVO');
    return relatorioListaNotebooks(tabela?.linhasDaTela() ?? [], {
      inativosEscondidos: (tabela?.passamNaBusca(escondidos) ?? escondidos).length,
      filtros: filtrosDaTela({
        filtros: [{ rotulo: 'Status', valor: status, opcoes: FILTRO_STATUS, todos: TODOS }],
        busca,
        inativos: mostrarInativos,
      }),
      ordem: ordemDaTela(ORDER_BY, sorted),
      mostrarInativos,
    });
  }

  // Item 18c: a janela "Gerar relatório" (formato em lib/relatorio-escolhas.js),
  // começando com os filtros da tela.
  const janela = {
    tela: 'Notebooks',
    linhas: notebooks,
    tabelaRef,
    filtros: [
      {
        id: 'status',
        rotulo: 'Status',
        opcoes: STATUS_NOTEBOOK,
        valor: (nb) => nb.status,
        inicial: selecaoDaTela(status, TODOS, STATUS_NOTEBOOK, mostrarInativos ? null : 'INATIVO'),
      },
    ],
    inativo: { filtro: 'status', valor: 'INATIVO' },
    busca: {
      texto: busca,
      dica: 'modelo, processador...',
      sugestoes: (nb) => [{ texto: nb.modelo }],
    },
    periodo: [
      { value: 'criado_em', label: 'Cadastrado em', dia: (nb) => diaDeDataHora(nb.criado_em) },
    ],
    ordens: ORDER_BY,
    ordemInicial: sorted[0],
    montar: (linhas, opcoes) => relatorioListaNotebooks(linhas, opcoes),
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
        <h4 className="font-semibold text-lg">Notebooks</h4>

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
              placeholder="Buscar por modelo, processador..."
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
            items={mostrarInativos ? FILTRO_STATUS : FILTRO_STATUS_SEM_INATIVO}
            value={status}
            onValueChange={setStatus}
            dica="Status"
          />
          <BotaoMostrarInativos
            mostrando={mostrarInativos}
            quantidade={contagem.INATIVO}
            onToggle={alternarInativos}
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {notebooks.length - contagem.INATIVO} em uso · {contagem.DISPONIVEL} disponíveis ·{' '}
            {contagem.INDISPONIVEL} emprestados · {contagem.MANUTENCAO} em manutenção
          </span>
          <BotaoExportar montarRelatorio={montarRelatorio} janela={janela} />
        </div>

        {erro && (
          <p className="text-sm text-destructive">Não foi possível carregar os notebooks: {erro}</p>
        )}
        <NotebooksDataTable
          notebooks={notebooksFiltrados}
          filterValue={busca}
          sorting={sorted}
          onSortingChange={setSorted}
          tabelaRef={tabelaRef}
        />
      </div>
    </div>
  );
}
