import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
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
import { buscarAluno, buscarNotebook, listarLogs } from '@/lib/api';
import { USUARIOS_ALTERADOS } from '@/lib/eventos';
import { lerLinhasSalvas } from '@/lib/linhas-por-pagina';

// Aba "Logs": histórico de quem criou, editou ou excluiu o quê e quando.
// Itens 22a e 22b: uma aba por área (Todos, Alunos, Notebooks...), um filtro
// por tipo de ação em cada uma, e a busca e as páginas feitas pela API (antes
// só apareciam as 1000 ações mais recentes).
// Item 22c ("Ver histórico" nas listas de Alunos e Notebooks): com ?aluno=<RM>
// ou ?notebook=<id> na URL, mostra só o que envolve aquele aluno ou notebook
// (o cadastro, os empréstimos, as devoluções, as entregas e os consertos).

// desc = ordem inicial ao escolher a opção (Data começa pelos mais recentes).
// O botão ao lado inverte a ordem.
const ORDER_BY = [
  { label: 'Data', value: 'criado_em', desc: true },
  { label: 'Quem', value: 'nome_usuario', desc: false },
  { label: 'Ação', value: 'acao', desc: false },
];
const TODOS = 'TODOS';
const ESPERA_DA_BUSCA_MS = 300; // busca só depois de parar de digitar

// Nome mostrado no aviso enquanto o nome de verdade não chega (ou se ele não existe mais).
function rotuloProvisorio(tipo, id) {
  return tipo === 'aluno' ? `RM ${id}` : `Notebook nº ${id}`;
}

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

  const [params, setParams] = useSearchParams();
  // O aluno ou notebook do "Ver histórico" (se vierem os dois, vale o aluno).
  const alunoDaUrl = params.get('aluno') || null;
  const notebookDaUrl = alunoDaUrl ? null : params.get('notebook') || null;
  const tipoRegistro = alunoDaUrl ? 'aluno' : notebookDaUrl ? 'notebook' : null;
  const idRegistro = alunoDaUrl ?? notebookDaUrl;
  const chaveRegistro = tipoRegistro ? `${tipoRegistro}:${idRegistro}` : null;
  // nome do aluno/notebook para o aviso; vale só para a chave em que foi buscado
  const [nomeRegistro, setNomeRegistro] = useState({ chave: null, texto: '' });
  // trocou de aluno/notebook (ou saiu do filtro, ou voltou pelo navegador): página 1
  const [registroAnterior, setRegistroAnterior] = useState(chaveRegistro);
  if (registroAnterior !== chaveRegistro) {
    setRegistroAnterior(chaveRegistro);
    setPagina(1);
  }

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
      aluno: tipoRegistro === 'aluno' ? idRegistro : null,
      notebook: tipoRegistro === 'notebook' ? idRegistro : null,
    }),
    [area, tipo, buscaAplicada, pagina, porPagina, ordem, tipoRegistro, idRegistro],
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

  // Busca o nome do aluno ou do notebook do "Ver histórico" para o aviso.
  useEffect(() => {
    if (!tipoRegistro) return undefined;
    let atual = true;
    const chave = `${tipoRegistro}:${idRegistro}`;
    const buscar =
      tipoRegistro === 'aluno'
        ? buscarAluno(idRegistro).then((a) => `${a.nome_completo} (RM ${a.rm_aluno})`)
        : buscarNotebook(idRegistro).then((n) => `Notebook nº ${n.id_notebook} (${n.modelo})`);
    buscar
      .then((texto) => {
        if (atual) setNomeRegistro({ chave, texto });
      })
      // Excluído de vez ou endereço errado: fica o RM / número.
      .catch(() => {
        if (atual) setNomeRegistro({ chave, texto: '' });
      });
    return () => {
      atual = false;
    };
  }, [tipoRegistro, idRegistro]);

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

  // Sai do "Ver histórico" e mostra o histórico inteiro (continua na aba Logs).
  function verTodoHistorico() {
    setParams((atuais) => {
      const novos = new URLSearchParams(atuais);
      novos.delete('aluno');
      novos.delete('notebook');
      return novos;
    });
  }

  const filtrando = tipo !== TODOS || buscaAplicada || tipoRegistro;
  const nomeDoAviso =
    nomeRegistro.chave === chaveRegistro && nomeRegistro.texto
      ? nomeRegistro.texto
      : rotuloProvisorio(tipoRegistro, idRegistro);

  return (
    <div className="rounded-md border-2">
      <div className="flex items-center justify-between rounded-t-md px-4 w-full h-16 bg-card max-md:h-auto max-md:flex-col max-md:items-stretch max-md:gap-2 max-md:py-3">
        <h4 className="font-semibold text-lg">Logs</h4>

        <div className="flex gap-2 max-md:w-full">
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
          <InputGroup className="ml-2 max-md:ml-0 max-md:min-w-0 max-md:flex-1">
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
        {tipoRegistro && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted/50 px-3 py-2">
            <ClipboardTextIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden />
            <p className="flex-1 text-sm">
              Histórico de <span className="font-semibold">{nomeDoAviso}</span>:{' '}
              {tipoRegistro === 'aluno'
                ? 'o cadastro, os empréstimos de notebook, as devoluções e as entregas de kit.'
                : 'o cadastro, os empréstimos, as devoluções e os consertos.'}
            </p>
            <Button variant="outline" size="sm" onClick={verTodoHistorico}>
              <XIcon />
              Ver todo o histórico
            </Button>
          </div>
        )}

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
