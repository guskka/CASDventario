import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectGroup,
} from '@/components/ui/select';

import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import FiltroSelect from '@/components/filtro-select';
import LogsDataTable from '../logs-columns';
import LogDetalhesDialog from './log-detalhes-dialog';
import { AREAS_LOG } from '../log-textos';
import { listarLogs } from '@/lib/api';
import { USUARIOS_ALTERADOS } from '@/lib/eventos';
import { lerLinhasSalvas } from '@/lib/linhas-por-pagina';

// Aba "Logs": histórico de quem criou, editou ou excluiu o quê e quando.
// Itens 22a e 22b: uma aba por área (Todos, Alunos, Notebooks...), um filtro
// por tipo de ação em cada uma, e a busca e as páginas feitas pela API (antes
// só apareciam as 1000 ações mais recentes).

// desc = ordem inicial ao escolher a opção (Data começa pelos mais recentes).
// O botão ao lado inverte a ordem.
const ORDER_BY = [
  { label: 'Data', value: 'criado_em', desc: true },
  { label: 'Quem', value: 'nome_usuario', desc: false },
  { label: 'Ação', value: 'acao', desc: false },
];
const TODOS = 'TODOS';
const ESPERA_DA_BUSCA_MS = 300; // busca só depois de parar de digitar

// "1 ação registrada", "35 ações encontradas"...
function contagem(n, filtrando) {
  const palavra = filtrando ? 'encontrada' : 'registrada';
  return n === 1 ? `1 ação ${palavra}` : `${n.toLocaleString('pt-BR')} ações ${palavra}s`;
}

// areaInicial: aba aberta ao entrar (ex.: /usermanagement?aba=logs&area=entregas).
export default function LogsSection({ areaInicial = 'todos' }) {
  const [area, setArea] = useState(() =>
    AREAS_LOG.some((a) => a.value === areaInicial) ? areaInicial : 'todos',
  );
  const [tipo, setTipo] = useState(TODOS);
  const [busca, setBusca] = useState('');
  const [buscaAplicada, setBuscaAplicada] = useState('');
  const [sorted, setSorted] = useState([{ id: 'criado_em', desc: true }]);
  const [pagina, setPagina] = useState(1);
  const [porPagina, setPorPagina] = useState(() => lerLinhasSalvas('logs') ?? 20);
  const [versao, setVersao] = useState(0); // muda para recarregar
  // resposta.chave diz a que pedido a resposta pertence: enquanto ela não é a
  // do pedido atual, a tela mostra "Carregando..." (e a página anterior).
  const [resposta, setResposta] = useState({ chave: null, logs: [], total: 0, erro: '' });
  const [logAberto, setLogAberto] = useState(null); // linha clicada (janela de detalhes)
  const faixaDasAbas = useRef(null);

  const areaAtual = AREAS_LOG.find((a) => a.value === area);
  const opcoesTipo = [{ label: 'Todas as ações', value: TODOS }, ...areaAtual.tipos];

  // A busca vai para a API só quando a pessoa para de digitar, e volta para a página 1.
  useEffect(() => {
    const espera = setTimeout(() => {
      setBuscaAplicada(busca.trim());
      setPagina(1);
    }, ESPERA_DA_BUSCA_MS);
    return () => clearTimeout(espera);
  }, [busca]);

  const ordem = sorted[0];
  const filtros = useMemo(
    () => ({
      area,
      tipo: tipo === TODOS ? null : tipo,
      busca: buscaAplicada,
      pagina,
      porPagina,
      ordem: ordem.id,
      direcao: ordem.desc ? 'desc' : 'asc',
    }),
    [area, tipo, buscaAplicada, pagina, porPagina, ordem],
  );
  const chave = `${JSON.stringify(filtros)}#${versao}`;
  const carregando = resposta.chave !== chave;

  useEffect(() => {
    let atual = true; // uma resposta atrasada (de um filtro antigo) é ignorada
    listarLogs(filtros)
      .then((dados) => {
        if (atual) setResposta({ chave, logs: dados.logs, total: dados.total, erro: '' });
      })
      .catch((error) => {
        if (atual) setResposta({ chave, logs: [], total: 0, erro: error.message });
      });
    return () => {
      atual = false;
    };
  }, [filtros, chave]);

  // Uma edição feita nesta tela gera um log novo: recarrega o histórico.
  useEffect(() => {
    const recarregar = () => setVersao((v) => v + 1);
    window.addEventListener(USUARIOS_ALTERADOS, recarregar);
    return () => window.removeEventListener(USUARIOS_ALTERADOS, recarregar);
  }, []);

  // No celular as abas não cabem: a faixa rola até a aba escolhida (ex.: quem
  // chega pelo botão "Logs" da tela de Entregas já vê "Entregas" marcada).
  // Repete quando a fonte termina de carregar, porque aí as abas ficam mais largas.
  useEffect(() => {
    let ativo = true;
    function mostrarAbaEscolhida() {
      const faixa = faixaDasAbas.current;
      const escolhida = faixa?.querySelector('[aria-selected="true"]');
      if (!ativo || !escolhida) return;
      const caixa = faixa.getBoundingClientRect();
      const aba = escolhida.getBoundingClientRect();
      if (aba.left < caixa.left || aba.right > caixa.right) {
        faixa.scrollLeft += aba.left - caixa.left - (caixa.width - aba.width) / 2;
      }
    }
    mostrarAbaEscolhida();
    document.fonts?.ready.then(mostrarAbaEscolhida);
    return () => {
      ativo = false;
    };
  }, [area]);

  function trocarArea(nova) {
    setArea(nova);
    setTipo(TODOS); // cada área tem os seus tipos de ação
    setPagina(1);
  }

  function trocarTipo(novo) {
    setTipo(novo);
    setPagina(1);
  }

  const handleOrderByChange = (columnId) => {
    const opcao = ORDER_BY.find((item) => item.value === columnId);
    if (opcao) {
      setSorted([{ id: opcao.value, desc: opcao.desc }]);
      setPagina(1);
    }
  };

  const inverterOrdem = () => {
    setSorted(([atual]) => [{ id: atual.id, desc: !atual.desc }]);
    setPagina(1);
  };

  const mudarPagina = useCallback(({ pagina: nova, porPagina: linhas }) => {
    setPagina(nova);
    setPorPagina(linhas);
  }, []);

  const filtrando = tipo !== TODOS || buscaAplicada;

  return (
    <div className="rounded-md border-2">
      <div className="flex items-center justify-between rounded-t-md px-4 w-full h-16 bg-card">
        <h4 className="font-semibold text-lg">Logs</h4>

        <div className="flex gap-2">
          <Select items={ORDER_BY} value={sorted[0]?.id} onValueChange={handleOrderByChange}>
            <Tooltip>
              <TooltipTrigger render={<SelectTrigger />}>
                <SelectValue />
              </TooltipTrigger>
              <TooltipContent side="bottom">Ordenar por</TooltipContent>
            </Tooltip>
            <SelectContent>
              <SelectGroup>
                {ORDER_BY.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <BotaoDirecaoOrdem desc={sorted[0]?.desc} onToggle={inverterOrdem} />
          <InputGroup className="ml-2">
            <InputGroupInput
              placeholder="Buscar no histórico..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              aria-label="Buscar no histórico"
            />
            <InputGroupAddon>
              <MagnifyingGlassIcon />
            </InputGroupAddon>
          </InputGroup>
        </div>
      </div>

      <div className="p-4 w-full space-y-4">
        {/* Uma aba por área; rola para o lado quando a tela é estreita. */}
        <Tabs value={area} onValueChange={trocarArea}>
          <div ref={faixaDasAbas} className="overflow-x-auto pb-1">
            <TabsList aria-label="Área do histórico" className="w-max">
              {AREAS_LOG.map((a) => (
                <TabsTrigger key={a.value} value={a.value}>
                  {a.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        </Tabs>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Filtrar:</span>
          <FiltroSelect
            key={area}
            items={opcoesTipo}
            value={tipo}
            onValueChange={trocarTipo}
            dica="Tipo de ação"
          />
          <span className="ml-auto text-sm text-muted-foreground" aria-live="polite">
            {carregando
              ? 'Carregando...'
              : contagem(resposta.total, filtrando)}
          </span>
        </div>

        {resposta.erro && (
          <p className="text-sm text-destructive">
            Não foi possível carregar o histórico: {resposta.erro}
          </p>
        )}
        <p className="text-sm text-muted-foreground">Clique numa linha para ver todos os detalhes.</p>
        <LogsDataTable
          logs={resposta.logs}
          sorting={sorted}
          onRowClick={setLogAberto}
          paginacao={{ pagina, porPagina, total: resposta.total, aoMudar: mudarPagina }}
        />
      </div>
      <LogDetalhesDialog log={logAberto} onFechar={() => setLogAberto(null)} />
    </div>
  );
}
