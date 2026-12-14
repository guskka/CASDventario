import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import BotaoExportar from '@/components/botao-exportar';
import BotaoMostrarInativos from '@/components/botao-mostrar-inativos';
import FiltroSelect from '@/components/filtro-select';
import TiposMaterialDataTable from '../tipos-material-columns';
import TipoMaterialDialog from './tipo-material-dialog';
import { listarMateriais } from '@/lib/api';
import { MATERIAIS_ALTERADOS } from '@/lib/eventos';
import { filtrosDaTela, ordemDaTela } from '@/lib/exportar';
import { ORIGENS } from '@/lib/remessas-textos';
import { relatorioTiposMaterial } from '../exportar-tipos-material';

// Item C: aba "Tipos de material" do Estoque. Mesmo modelo da lista de
// alunos: busca, ordem, filtro de origem e os inativos escondidos até
// "Mostrar inativos".

const ORDER_BY = [
  { label: 'Nome', value: 'nome' },
  { label: 'Origem', value: 'origem' },
  { label: 'Remessas', value: 'qtd_remessas' },
];

const TODOS = 'TODOS';
const FILTRO_ORIGEM = [{ label: 'Todas as origens', value: TODOS }, ...ORIGENS];

export default function TiposMaterialSection() {
  const [materiais, setMateriais] = useState([]);
  const [busca, setBusca] = useState('');
  const [sorted, setSorted] = useState([{ id: 'nome', desc: false }]);
  const [origem, setOrigem] = useState(TODOS);
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [erro, setErro] = useState('');
  const tabelaRef = useRef(null); // as linhas da tela, para o Exportar

  useEffect(() => {
    function carregar() {
      listarMateriais(true)
        .then((data) => {
          setMateriais(data);
          setErro('');
        })
        .catch((error) => setErro(error.message));
    }

    carregar();
    // Recarrega depois de cadastrar, editar, inativar, reativar ou excluir um tipo.
    window.addEventListener(MATERIAIS_ALTERADOS, carregar);
    return () => window.removeEventListener(MATERIAIS_ALTERADOS, carregar);
  }, []);

  const passaNoFiltro = useCallback(
    (material) => origem === TODOS || material.origem === origem,
    [origem],
  );
  // Os inativos ficam escondidos até "Mostrar inativos" ser ligado.
  const materiaisFiltrados = useMemo(
    () => materiais.filter((m) => (mostrarInativos || m.ativo) && passaNoFiltro(m)),
    [materiais, mostrarInativos, passaNoFiltro],
  );
  const quantidadeInativos = materiais.filter((m) => !m.ativo).length;

  // O que está na tela (busca, filtro e ordem), de todas as páginas. O resumo
  // conta também os inativos escondidos que passariam pelo filtro e pela busca.
  function montarRelatorio() {
    const tabela = tabelaRef.current;
    const escondidos = mostrarInativos ? [] : materiais.filter((m) => !m.ativo && passaNoFiltro(m));
    return relatorioTiposMaterial(tabela?.linhasDaTela() ?? [], {
      mostrarInativos,
      inativosEscondidos: (tabela?.passamNaBusca(escondidos) ?? escondidos).length,
      filtros: filtrosDaTela({
        filtros: [{ rotulo: 'Origem', valor: origem, opcoes: FILTRO_ORIGEM, todos: TODOS }],
        busca,
        inativos: mostrarInativos,
      }),
      ordem: ordemDaTela(ORDER_BY, sorted),
    });
  }

  const handleOrderByChange = (columnId) => {
    if (columnId) {
      setSorted(([atual]) => [{ id: columnId, desc: atual?.desc ?? false }]);
    }
  };
  const inverterOrdem = () => setSorted(([atual]) => [{ id: atual.id, desc: !atual.desc }]);

  return (
    <div className="rounded-md border-2">
      <div className="flex items-center justify-between rounded-t-md px-4 w-full h-16 bg-card max-md:h-auto max-md:flex-col max-md:items-stretch max-md:gap-2 max-md:py-3">
        <h4 className="font-semibold text-lg">Tipos de material</h4>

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
              placeholder="Buscar tipo de material..."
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
          <BotaoMostrarInativos
            mostrando={mostrarInativos}
            quantidade={quantidadeInativos}
            onToggle={() => setMostrarInativos(!mostrarInativos)}
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {materiais.length} {materiais.length === 1 ? 'tipo cadastrado' : 'tipos cadastrados'}
          </span>
          <BotaoExportar montarRelatorio={montarRelatorio} />
          <TipoMaterialDialog />
        </div>

        <p className="text-sm text-muted-foreground">
          Tipo inativo não aparece na hora de registrar uma remessa nova. O estoque que já existe
          dele continua na aba Estoque e pode ser entregue.
        </p>
        {erro && (
          <p className="text-sm text-destructive">
            Não foi possível carregar os tipos de material: {erro}
          </p>
        )}
        <TiposMaterialDataTable
          materiais={materiaisFiltrados}
          filterValue={busca}
          sorting={sorted}
          onSortingChange={setSorted}
          tabelaRef={tabelaRef}
        />
      </div>
    </div>
  );
}
