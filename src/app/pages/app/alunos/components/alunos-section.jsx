import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass';

import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group';

import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import BotaoExportar from '@/components/botao-exportar';
import BotaoMostrarInativos from '@/components/botao-mostrar-inativos';
import FiltroSelect from '@/components/filtro-select';
import AlunosDataTable from '../columns';
import { listarAlunos, listarEmprestimos, listarEntregas, resumoEstoque } from '@/lib/api';
import { ALUNOS_ALTERADOS } from '@/lib/eventos';
import { filtrosDaTela, ordemDaTela } from '@/lib/exportar';
import { diaDeDataHora } from '@/lib/relatorio';
import { selecaoDaTela } from '@/lib/relatorio-escolhas';
import { CURSOS, SEM_TURMA, STATUS_ALUNO, TURMAS } from '@/lib/alunos-textos';
import { relatorioListaAlunos } from '../exportar-alunos';

// Lista de alunos: mesmo modelo da lista de administradores
// (components/table-section.jsx), com filtros de curso, turma e status.

const ORDER_BY = [
  { label: 'Nome', value: 'nome' },
  { label: 'RM', value: 'rm_aluno' },
  { label: 'Turma', value: 'turma' },
  { label: 'Curso', value: 'curso' },
  { label: 'Status', value: 'status' },
];

const TODOS = 'TODOS';
const FILTRO_CURSO = [{ label: 'Todos os cursos', value: TODOS }, ...CURSOS];
const FILTRO_TURMA = [{ label: 'Todas as turmas', value: TODOS }, ...TURMAS];
const FILTRO_STATUS = [{ label: 'Todos os status', value: TODOS }, ...STATUS_ALUNO];
// Com os inativos escondidos, o filtro de status não oferece "Inativo".
const FILTRO_STATUS_SEM_INATIVO = FILTRO_STATUS.filter((opcao) => opcao.value !== 'INATIVO');

export default function AlunosSection() {
  const [alunos, setAlunos] = useState([]);
  const [busca, setBusca] = useState('');
  const [sorted, setSorted] = useState([{ id: 'nome', desc: false }]);
  const [curso, setCurso] = useState(TODOS);
  const [turma, setTurma] = useState(TODOS);
  const [status, setStatus] = useState(TODOS);
  const [mostrarInativos, setMostrarInativos] = useState(false);
  const [erro, setErro] = useState('');
  const tabelaRef = useRef(null); // as linhas da tela, para o Exportar

  useEffect(() => {
    function carregar() {
      listarAlunos()
        .then((data) => {
          setAlunos(data);
          setErro('');
        })
        .catch((error) => setErro(error.message));
    }

    carregar();

    // Recarrega depois de cadastrar, editar ou inativar um aluno.
    window.addEventListener(ALUNOS_ALTERADOS, carregar);
    return () => window.removeEventListener(ALUNOS_ALTERADOS, carregar);
  }, []);

  // Os filtros de curso, turma e status (a busca por texto é da tabela).
  const passaNosFiltros = useCallback(
    (aluno) =>
      (curso === TODOS || aluno.curso === curso) &&
      (turma === TODOS || (aluno.turma ?? SEM_TURMA) === turma) &&
      (status === TODOS || aluno.status === status),
    [curso, turma, status],
  );
  // Os inativos ficam escondidos até "Mostrar inativos" ser ligado.
  const alunosFiltrados = useMemo(
    () =>
      alunos.filter(
        (aluno) => (mostrarInativos || aluno.status !== 'INATIVO') && passaNosFiltros(aluno),
      ),
    [alunos, mostrarInativos, passaNosFiltros],
  );
  const quantidadeInativos = alunos.filter((aluno) => aluno.status === 'INATIVO').length;

  function alternarInativos() {
    // Ao esconder os inativos, o filtro "Inativo" deixa de fazer sentido.
    if (mostrarInativos && status === 'INATIVO') setStatus(TODOS);
    setMostrarInativos(!mostrarInativos);
  }

  // Item 18b: o resumo usa os empréstimos e as entregas, buscados na hora.
  async function dadosDoResumo() {
    const [emprestimos, materiais, entregas] = await Promise.all([
      listarEmprestimos(),
      resumoEstoque(),
      listarEntregas(),
    ]);
    return { emprestimos, materiais, entregas };
  }

  // Item 18a: o que está na tela (busca, filtros e ordem), de todas as páginas.
  // Item 18b: o resumo conta também os inativos escondidos que passariam pelos
  // filtros e pela busca.
  async function montarRelatorio() {
    // a tela no momento do clique (antes de esperar a API)
    const tabela = tabelaRef.current;
    const linhas = tabela?.linhasDaTela() ?? [];
    const escondidos = mostrarInativos
      ? []
      : alunos.filter((aluno) => aluno.status === 'INATIVO' && passaNosFiltros(aluno));
    const inativosEscondidos = (tabela?.passamNaBusca(escondidos) ?? escondidos).length;
    return relatorioListaAlunos(linhas, {
      inativosEscondidos,
      ...(await dadosDoResumo()),
      filtros: filtrosDaTela({
        filtros: [
          { rotulo: 'Curso', valor: curso, opcoes: FILTRO_CURSO, todos: TODOS },
          { rotulo: 'Turma', valor: turma, opcoes: FILTRO_TURMA, todos: TODOS },
          { rotulo: 'Status', valor: status, opcoes: FILTRO_STATUS, todos: TODOS },
        ],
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
    tela: 'Alunos',
    linhas: alunos,
    tabelaRef,
    filtros: [
      {
        id: 'status',
        rotulo: 'Status',
        opcoes: STATUS_ALUNO,
        valor: (a) => a.status,
        inicial: selecaoDaTela(status, TODOS, STATUS_ALUNO, mostrarInativos ? null : 'INATIVO'),
      },
      {
        id: 'curso',
        rotulo: 'Curso',
        opcoes: CURSOS,
        valor: (a) => a.curso,
        inicial: selecaoDaTela(curso, TODOS),
      },
      {
        id: 'turma',
        rotulo: 'Turma',
        opcoes: TURMAS,
        valor: (a) => a.turma ?? SEM_TURMA,
        inicial: selecaoDaTela(turma, TODOS),
      },
    ],
    inativo: { filtro: 'status', valor: 'INATIVO' },
    busca: {
      texto: busca,
      dica: 'nome, RM ou email',
      sugestoes: (a) => [{ texto: a.nome_completo, detalhe: `RM ${a.rm_aluno}` }],
    },
    periodo: [
      { value: 'criado_em', label: 'Cadastrado em', dia: (a) => diaDeDataHora(a.criado_em) },
    ],
    ordens: ORDER_BY,
    ordemInicial: sorted[0],
    montar: async (linhas, opcoes) =>
      relatorioListaAlunos(linhas, { ...opcoes, ...(await dadosDoResumo()) }),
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
        <h4 className="font-semibold text-lg">Alunos</h4>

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
              placeholder="Buscar por nome, RM ou email..."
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
          <FiltroSelect items={FILTRO_CURSO} value={curso} onValueChange={setCurso} dica="Curso" />
          <FiltroSelect items={FILTRO_TURMA} value={turma} onValueChange={setTurma} dica="Turma" />
          <FiltroSelect
            items={mostrarInativos ? FILTRO_STATUS : FILTRO_STATUS_SEM_INATIVO}
            value={status}
            onValueChange={setStatus}
            dica="Status"
          />
          <BotaoMostrarInativos
            mostrando={mostrarInativos}
            quantidade={quantidadeInativos}
            onToggle={alternarInativos}
          />
          <span className="ml-auto text-sm text-muted-foreground">
            {alunos.length} {alunos.length === 1 ? 'aluno cadastrado' : 'alunos cadastrados'}
          </span>
          <BotaoExportar montarRelatorio={montarRelatorio} janela={janela} />
        </div>

        {erro && (
          <p className="text-sm text-destructive">Não foi possível carregar os alunos: {erro}</p>
        )}
        <AlunosDataTable
          alunos={alunosFiltrados}
          filterValue={busca}
          sorting={sorted}
          onSortingChange={setSorted}
          tabelaRef={tabelaRef}
        />
      </div>
    </div>
  );
}
