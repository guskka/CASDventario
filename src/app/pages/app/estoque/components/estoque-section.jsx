import { useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import BotaoExportar from '@/components/botao-exportar';
import FiltroSelect from '@/components/filtro-select';
import EstoqueDataTable from '../columns';
import { resumoEstoque } from '@/lib/api';
import { REMESSAS_ALTERADAS } from '@/lib/eventos';
import { filtrosDaTela, ordemDaTela } from '@/lib/exportar';
import { selecaoDaTela } from '@/lib/relatorio-escolhas';
import { relatorioEstoque } from '../exportar-estoque';

// Tela Estoque: quanto há de cada material (somando todas as remessas).
// Mesmo modelo das outras listas, mas só de consulta.

const ORDER_BY = [
  { label: 'Material', value: 'nome' },
  { label: 'Ano letivo', value: 'ano_letivo_material' },
  { label: 'Disponíveis', value: 'qtd_disponivel' },
];

const TODOS = 'TODOS';
// só na janela "Gerar relatório" (item 18c)
const SITUACOES_ESTOQUE = [
  { label: 'Com saldo', value: 'COM_SALDO' },
  { label: 'Esgotado', value: 'ESGOTADO' },
];

export default function EstoqueSection() {
  const [grupos, setGrupos] = useState([]);
  const [busca, setBusca] = useState('');
  const [sorted, setSorted] = useState([{ id: 'nome', desc: false }]);
  const [material, setMaterial] = useState(TODOS);
  const [ano, setAno] = useState(TODOS);
  const [erro, setErro] = useState('');
  const tabelaRef = useRef(null); // as linhas da tela, para o Exportar

  useEffect(() => {
    function carregar() {
      resumoEstoque()
        .then((data) => {
          setGrupos(data);
          setErro('');
        })
        .catch((error) => setErro(error.message));
    }

    carregar();
    window.addEventListener(REMESSAS_ALTERADAS, carregar);
    return () => window.removeEventListener(REMESSAS_ALTERADAS, carregar);
  }, []);

  // Opções dos filtros a partir do que existe no estoque.
  const filtroMaterial = useMemo(
    () => [
      { label: 'Todos os materiais', value: TODOS },
      ...[...new Set(grupos.map((g) => g.material))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR'))
        .map((nome) => ({ label: nome, value: nome })),
    ],
    [grupos],
  );
  const filtroAno = useMemo(
    () => [
      { label: 'Todos os anos', value: TODOS },
      ...[...new Set(grupos.map((g) => g.ano_letivo_material))]
        .sort((a, b) => b - a)
        .map((valor) => ({ label: String(valor), value: String(valor) })),
    ],
    [grupos],
  );

  const gruposFiltrados = useMemo(
    () =>
      grupos.filter(
        (g) =>
          (material === TODOS || g.material === material) &&
          (ano === TODOS || String(g.ano_letivo_material) === ano),
      ),
    [grupos, material, ano],
  );

  const totalDisponivel = grupos.reduce((soma, g) => soma + g.qtd_disponivel, 0);
  const esgotados = grupos.filter((g) => g.qtd_disponivel === 0).length;

  // Item 18a: o que está na tela (busca, filtros e ordem), de todas as páginas.
  function montarRelatorio() {
    return relatorioEstoque(tabelaRef.current?.linhasDaTela() ?? [], {
      filtros: filtrosDaTela({
        filtros: [
          { rotulo: 'Material', valor: material, opcoes: filtroMaterial, todos: TODOS },
          { rotulo: 'Ano letivo', valor: ano, opcoes: filtroAno, todos: TODOS },
        ],
        busca,
      }),
      ordem: ordemDaTela(ORDER_BY, sorted),
    });
  }

  // Item 18c: a janela "Gerar relatório" (formato em lib/relatorio-escolhas.js),
  // começando com os filtros da tela. Sem período: o estoque já tem o ano letivo.
  const janela = {
    tela: 'Estoque',
    linhas: grupos,
    tabelaRef,
    filtros: [
      {
        id: 'material',
        rotulo: 'Tipo de material',
        opcoes: filtroMaterial.filter((o) => o.value !== TODOS),
        valor: (g) => g.material,
        inicial: selecaoDaTela(material, TODOS),
      },
      {
        id: 'ano',
        rotulo: 'Ano letivo',
        opcoes: filtroAno.filter((o) => o.value !== TODOS),
        valor: (g) => String(g.ano_letivo_material),
        inicial: selecaoDaTela(ano, TODOS),
      },
      {
        id: 'situacao',
        rotulo: 'Situação',
        opcoes: SITUACOES_ESTOQUE,
        valor: (g) => (g.qtd_disponivel > 0 ? 'COM_SALDO' : 'ESGOTADO'),
      },
    ],
    busca: { texto: busca, dica: 'material', sugestoes: (g) => [{ texto: g.nome }] },
    ordens: ORDER_BY,
    ordemInicial: sorted[0],
    montar: (linhas, opcoes) => relatorioEstoque(linhas, opcoes),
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
        <h4 className="font-semibold text-lg">Estoque por material</h4>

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
              placeholder="Buscar material..."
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
            items={filtroMaterial}
            value={material}
            onValueChange={setMaterial}
            dica="Tipo de material"
          />
          <FiltroSelect items={filtroAno} value={ano} onValueChange={setAno} dica="Ano letivo" />
          <span className="ml-auto text-sm text-muted-foreground">
            {grupos.length} {grupos.length === 1 ? 'material' : 'materiais'} · {totalDisponivel}{' '}
            itens disponíveis · {esgotados} esgotado(s)
          </span>
          <BotaoExportar montarRelatorio={montarRelatorio} janela={janela} />
        </div>

        {erro && (
          <p className="text-sm text-destructive">Não foi possível carregar o estoque: {erro}</p>
        )}
        {grupos.length === 0 && !erro && (
          <p className="text-sm text-muted-foreground">
            O estoque está vazio. Registre uma remessa na tela Remessas para ele aparecer aqui.
          </p>
        )}
        <EstoqueDataTable
          grupos={gruposFiltrados}
          filterValue={busca}
          sorting={sorted}
          onSortingChange={setSorted}
          tabelaRef={tabelaRef}
        />
      </div>
    </div>
  );
}
