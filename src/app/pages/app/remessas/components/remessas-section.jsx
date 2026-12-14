import { useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import BotaoExportar from '@/components/botao-exportar';
import FiltroSelect from '@/components/filtro-select';
import RemessasDataTable from '../columns';
import { listarRemessas } from '@/lib/api';
import { REMESSAS_ALTERADAS } from '@/lib/eventos';
import { filtrosDaTela, ordemDaTela } from '@/lib/exportar';
import { diaDeData } from '@/lib/relatorio';
import { selecaoDaTela } from '@/lib/relatorio-escolhas';
import { relatorioListaRemessas } from '../exportar-remessas';
import { ORIGENS } from '@/lib/remessas-textos';

// Lista de remessas: mesmo modelo das listas de Alunos e Notebooks.

const ORDER_BY = [
  { label: 'Data de recebimento', value: 'data_recebimento' },
  { label: 'Nº', value: 'id_remessa' },
  { label: 'Recebidos', value: 'total_recebido' },
  { label: 'Disponíveis', value: 'total_disponivel' },
];

const TODAS = 'TODAS';
const FILTRO_ORIGEM = [{ label: 'Todas as origens', value: TODAS }, ...ORIGENS];

export default function RemessasSection() {
  const [remessas, setRemessas] = useState([]);
  const [busca, setBusca] = useState('');
  const [sorted, setSorted] = useState([{ id: 'data_recebimento', desc: true }]);
  const [origem, setOrigem] = useState(TODAS);
  const [erro, setErro] = useState('');
  const tabelaRef = useRef(null); // as linhas da tela, para o Exportar

  useEffect(() => {
    function carregar() {
      listarRemessas()
        .then((data) => {
          setRemessas(data);
          setErro('');
        })
        .catch((error) => setErro(error.message));
    }

    carregar();

    // Recarrega depois de registrar, editar ou excluir uma remessa.
    window.addEventListener(REMESSAS_ALTERADAS, carregar);
    return () => window.removeEventListener(REMESSAS_ALTERADAS, carregar);
  }, []);

  const remessasFiltradas = useMemo(
    () => remessas.filter((r) => origem === TODAS || r.origem === origem),
    [remessas, origem],
  );

  const totalDisponivel = remessas.reduce((soma, r) => soma + r.total_disponivel, 0);

  // Item 18a: o que está na tela (busca, filtro e ordem), de todas as páginas.
  function montarRelatorio() {
    return relatorioListaRemessas(tabelaRef.current?.linhasDaTela() ?? [], {
      filtros: filtrosDaTela({
        filtros: [{ rotulo: 'Origem', valor: origem, opcoes: FILTRO_ORIGEM, todos: TODAS }],
        busca,
      }),
      ordem: ordemDaTela(ORDER_BY, sorted),
    });
  }

  // Item 18c: a janela "Gerar relatório" (formato em lib/relatorio-escolhas.js),
  // começando com os filtros da tela.
  const janela = {
    tela: 'Remessas',
    linhas: remessas,
    tabelaRef,
    filtros: [
      {
        id: 'origem',
        rotulo: 'Origem',
        opcoes: ORIGENS,
        valor: (r) => r.origem,
        inicial: selecaoDaTela(origem, TODAS),
      },
    ],
    busca: {
      texto: busca,
      dica: 'material ou descrição',
      sugestoes: (r) => [
        { texto: r.descricao, detalhe: 'descrição' },
        ...r.itens.map((i) => ({ texto: i.material, detalhe: 'material' })),
      ],
    },
    periodo: [
      {
        value: 'data_recebimento',
        label: 'Recebida em',
        dia: (r) => diaDeData(r.data_recebimento),
      },
    ],
    ordens: ORDER_BY,
    ordemInicial: sorted[0],
    montar: (linhas, opcoes) => relatorioListaRemessas(linhas, opcoes),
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
        <h4 className="font-semibold text-lg">Remessas</h4>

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
              placeholder="Buscar por material ou descrição..."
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
            items={FILTRO_ORIGEM}
            value={origem}
            onValueChange={setOrigem}
            dica="Origem"
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {remessas.length} {remessas.length === 1 ? 'remessa' : 'remessas'} · {totalDisponivel}{' '}
            itens disponíveis no estoque
          </span>
          <BotaoExportar montarRelatorio={montarRelatorio} janela={janela} />
        </div>

        {erro && (
          <p className="text-sm text-destructive">Não foi possível carregar as remessas: {erro}</p>
        )}
        <RemessasDataTable
          remessas={remessasFiltradas}
          filterValue={busca}
          sorting={sorted}
          onSortingChange={setSorted}
          tabelaRef={tabelaRef}
        />
      </div>
    </div>
  );
}
