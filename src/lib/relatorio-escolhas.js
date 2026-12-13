// Item 18c: as regras da janela "Gerar relatório" (components/gerar-relatorio-dialog.jsx).
// Sem nada do navegador, para dar para testar no Node.
//
// Cada lista descreve a sua janela assim ("janela"):
//   tela: 'Alunos'                     nome da tela, para a descrição do arquivo
//   linhas: [...]                      TODAS as linhas carregadas (sem os filtros da tela)
//   tabelaRef: useRef da tabela        para a busca (passamNaBusca) e a ordem (valorDaColuna)
//   filtros: [{ id, rotulo, opcoes: [{ label, value }], valor(linha), inicial? }]
//            caixinhas de marcar; inicial = os valores marcados ao abrir (sem = todos)
//   inativo (opcional): { filtro: 'status', valor: 'INATIVO' }, nas telas que
//            escondem os inativos (para o cartão "Inativos fora da lista")
//   busca: { texto, dica, sugestoes(linha) }
//            a busca da tela, o que ela procura e o que sugerir enquanto a
//            pessoa digita: [{ texto, detalhe? }] de cada linha (ex.: o nome
//            do aluno e "RM 2026001"); escolher uma sugestão põe o texto na busca
//   periodo (opcional): [{ value, label, dia(linha) }], as datas que dá para
//            usar; dia() devolve a data como meia-noite em UTC (diaDeData/diaDeDataHora)
//   ordens: [{ label, value }]         as mesmas opções do "Ordenar por" da tela
//   ordemInicial: { id, desc }
//   montar(linhas, { filtros, ordem, mostrarInativos, inativosEscondidos })
//            a descrição do relatório (lib/relatorio.js), ou uma Promise dela

// ---------------------------------------------------------------------------
// Escolhas: o que a pessoa marcou na janela
// ---------------------------------------------------------------------------

// Como a janela começa: em PDF, com os filtros da tela e todas as colunas.
export function escolhasIniciais(janela, colunas = []) {
  return {
    formato: 'pdf',
    titulo: '',
    filtros: Object.fromEntries(
      janela.filtros.map((f) => [f.id, f.inicial ?? f.opcoes.map((o) => o.value)]),
    ),
    busca: janela.busca?.texto ?? '',
    periodo: { data: janela.periodo?.[0]?.value ?? null, de: '', ate: '' },
    ordem: { ...janela.ordemInicial },
    colunas: colunas.map((c) => c.titulo),
  };
}

// "Limpar filtros": tudo marcado, sem busca e sem período (formato, título,
// ordem e colunas ficam).
export function semFiltros(janela, escolhas) {
  return {
    ...escolhas,
    filtros: Object.fromEntries(janela.filtros.map((f) => [f.id, f.opcoes.map((o) => o.value)])),
    busca: '',
    periodo: { ...escolhas.periodo, de: '', ate: '' },
  };
}

// O valor de um filtro da tela ("TODOS" ou um valor) como caixinhas marcadas
// (null = todas). "semInativo": com os inativos escondidos na tela, "todos"
// quer dizer todos menos o inativo.
export function selecaoDaTela(valor, todos, opcoes, semInativo) {
  if (valor !== todos) return [valor];
  return semInativo ? opcoes.map((o) => o.value).filter((v) => v !== semInativo) : null;
}

// Por que ainda não dá para gerar (texto para a tela), ou null.
export function problemaNasEscolhas(janela, escolhas) {
  const vazio = janela.filtros.find((f) => !escolhas.filtros[f.id]?.length);
  if (vazio) return `Marque pelo menos uma opção em "${vazio.rotulo}".`;
  const { de, ate } = escolhas.periodo;
  if (de && ate && de > ate) return 'No período, a data "De" precisa vir antes da data "Até".';
  return null;
}

// ---------------------------------------------------------------------------
// Linhas: filtrar e ordenar
// ---------------------------------------------------------------------------

// "AAAA-MM-DD" de uma data à meia-noite em UTC (o que dia() devolve).
function diaIso(data) {
  return data ? data.toISOString().slice(0, 10) : null;
}

function passaNoPeriodo(linha, janela, periodo) {
  if (!periodo.de && !periodo.ate) return true;
  const data = janela.periodo?.find((p) => p.value === periodo.data);
  if (!data) return true;
  const dia = diaIso(data.dia(linha));
  if (!dia) return false; // sem a data (ex.: ainda não devolvido) não entra no período
  return (!periodo.de || dia >= periodo.de) && (!periodo.ate || dia <= periodo.ate);
}

function passamNaBusca(janela, linhas, texto) {
  const tabela = janela.tabelaRef?.current;
  return texto && tabela ? tabela.passamNaBusca(linhas, texto) : linhas;
}

// Linhas que passam pelas escolhas. ignorar = id de um filtro que não vale;
// comBusca: false = sem aplicar a busca (para as sugestões).
// Filtro com todas as opções marcadas não tira nada (nem linha sem o valor,
// como empréstimo de aluno sem curso).
function filtrar(janela, escolhas, { ignorar, comBusca = true } = {}) {
  const valem = janela.filtros.filter(
    (f) => f.id !== ignorar && (escolhas.filtros[f.id]?.length ?? 0) < f.opcoes.length,
  );
  const filtradas = janela.linhas.filter(
    (linha) =>
      valem.every((f) => escolhas.filtros[f.id].includes(f.valor(linha))) &&
      passaNoPeriodo(linha, janela, escolhas.periodo),
  );
  return comBusca ? passamNaBusca(janela, filtradas, escolhas.busca.trim()) : filtradas;
}

// Compara dois valores de uma coluna: números como números, texto em ordem
// alfabética (com "2" antes de "10"). Vazio fica sempre por último.
function compararValores(a, b) {
  const vazioA = a === null || a === undefined || a === '';
  const vazioB = b === null || b === undefined || b === '';
  if (vazioA || vazioB) return vazioA === vazioB ? 0 : vazioA ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'pt-BR', { numeric: true, sensitivity: 'base' });
}

function ordenarLinhas(janela, linhas, ordem) {
  const tabela = janela.tabelaRef?.current;
  if (!ordem?.id || !tabela) return linhas;
  const valor = tabela.valorDaColuna(ordem.id);
  const sinal = ordem.desc ? -1 : 1;
  return [...linhas].sort((a, b) => {
    const va = valor(a);
    const vb = valor(b);
    const vazio = (v) => v === null || v === undefined || v === '';
    // vazio por último também na ordem decrescente
    if (vazio(va) || vazio(vb)) return compararValores(va, vb);
    return sinal * compararValores(va, vb);
  });
}

// As linhas do relatório, já ordenadas, e o que o resumo precisa saber dos
// inativos: se aparecem, e quantos ficaram de fora (só quando a pessoa
// escondeu apenas os inativos, como o "Mostrar inativos" desligado).
export function linhasDoRelatorio(janela, escolhas) {
  const linhas = ordenarLinhas(janela, filtrar(janela, escolhas), escolhas.ordem);
  const inativo = janela.inativo;
  if (!inativo) return { linhas, mostrarInativos: undefined, inativosEscondidos: 0 };

  const filtro = janela.filtros.find((f) => f.id === inativo.filtro);
  const marcados = escolhas.filtros[inativo.filtro] ?? [];
  const mostrarInativos = marcados.includes(inativo.valor);
  const soEscondeuInativos =
    !mostrarInativos &&
    filtro.opcoes.every((o) => o.value === inativo.valor || marcados.includes(o.value));
  const inativosEscondidos = soEscondeuInativos
    ? filtrar(janela, escolhas, { ignorar: inativo.filtro }).filter(
        (l) => filtro.valor(l) === inativo.valor,
      ).length
    : 0;
  return { linhas, mostrarInativos, inativosEscondidos };
}

// ---------------------------------------------------------------------------
// Sugestões do campo Busca
// ---------------------------------------------------------------------------

// Para comparar sem ligar para acento e maiúscula ("joao" acha "João").
function semAcento(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
}

// O que sugerir enquanto a pessoa digita na Busca: as sugestões (nome do
// aluno, do notebook, do material...) das linhas que passam pelos outros
// filtros e que têm o texto digitado no texto ou no detalhe, sem repetir.
// Primeiro as que têm uma palavra começando pelo texto, depois em ordem
// alfabética. Até "maximo" sugestões; sem texto, nenhuma.
export function sugestoesDaBusca(janela, escolhas, maximo = 8) {
  const termo = semAcento(escolhas.busca.trim());
  const sugerir = janela.busca?.sugestoes;
  if (!termo || !sugerir) return [];

  const achadas = new Map();
  for (const linha of filtrar(janela, escolhas, { comBusca: false })) {
    for (const { texto, detalhe } of sugerir(linha)) {
      if (!texto) continue;
      const chave = `${texto}\n${detalhe ?? ''}`;
      if (achadas.has(chave) || !semAcento(`${texto} ${detalhe ?? ''}`).includes(termo)) continue;
      const comeca = ` ${semAcento(texto)}`.includes(` ${termo}`);
      achadas.set(chave, { texto, detalhe, comeca });
    }
  }
  return [...achadas.values()]
    .sort((a, b) => b.comeca - a.comeca || compararValores(a.texto, b.texto))
    .slice(0, maximo)
    .map(({ texto, detalhe }) => (detalhe ? { texto, detalhe } : { texto }));
}

// ---------------------------------------------------------------------------
// Textos do cabeçalho do arquivo
// ---------------------------------------------------------------------------

const diaBr = (iso) => iso.split('-').reverse().join('/');

// Os filtros usados, para o cabeçalho: [{ rotulo, valor }].
// colunasFora: os títulos das colunas que a pessoa tirou.
export function filtrosDoRelatorio(janela, escolhas, colunasFora = []) {
  const usados = [];
  for (const f of janela.filtros) {
    const marcados = escolhas.filtros[f.id] ?? [];
    if (marcados.length < f.opcoes.length) {
      usados.push({
        rotulo: f.rotulo,
        valor: f.opcoes
          .filter((o) => marcados.includes(o.value))
          .map((o) => o.label)
          .join(', '),
      });
    }
  }
  const busca = escolhas.busca.trim();
  if (busca) usados.push({ rotulo: 'Busca', valor: `"${busca}"` });
  const { data, de, ate } = escolhas.periodo;
  if (de || ate) {
    const nome = janela.periodo?.find((p) => p.value === data)?.label ?? 'Data';
    const valor =
      de && ate
        ? `de ${diaBr(de)} a ${diaBr(ate)}`
        : de
          ? `a partir de ${diaBr(de)}`
          : `até ${diaBr(ate)}`;
    usados.push({ rotulo: `Período (${nome.toLowerCase()})`, valor });
  }
  if (colunasFora.length)
    usados.push({ rotulo: 'Colunas retiradas', valor: colunasFora.join(', ') });
  return usados;
}

// "Nome, crescente"
export function textoDaOrdem(janela, ordem) {
  if (!ordem?.id) return null;
  const nome = janela.ordens.find((o) => o.value === ordem.id)?.label ?? ordem.id;
  return `${nome}, ${ordem.desc ? 'decrescente' : 'crescente'}`;
}

// ---------------------------------------------------------------------------
// Colunas
// ---------------------------------------------------------------------------

// As colunas que a janela oferece, a partir da descrição do relatório.
// A 1ª sempre entra: no Excel, o total da lista conta as linhas por ela.
export function colunasDaJanela(relatorio) {
  return relatorio.colunas.map((c, i) => ({
    titulo: c.titulo,
    fixa: i === 0,
    soExcel: c.pdf === false,
    soPdf: c.excel === false,
  }));
}

// As colunas que existem no formato escolhido: as "só no Excel" não
// aparecem quando o formato é PDF, e as "só no PDF" quando é Excel.
export function colunasDoFormato(colunas, formato) {
  return colunas.filter((c) => (formato === 'excel' ? !c.soPdf : !c.soExcel));
}

// Os títulos das colunas que a pessoa tirou, só do formato escolhido (uma
// coluna "só no Excel" desmarcada não muda nada no PDF).
export function colunasRetiradas(colunas, escolhas) {
  return colunasDoFormato(colunas, escolhas.formato)
    .filter((c) => !c.fixa && !escolhas.colunas.includes(c.titulo))
    .map((c) => c.titulo);
}

// O relatório sem as colunas retiradas (pelo título). Os cartões, tabelas
// e gráficos do resumo que usam uma coluna retirada saem junto.
export function semColunas(relatorio, retiradas) {
  const fora = new Set(retiradas);
  const colunas = relatorio.colunas.filter((c, i) => i === 0 || !fora.has(c.titulo));
  const chaves = new Set(colunas.map((c) => c.chave).filter(Boolean));
  const tem = (chave) => chave === undefined || chaves.has(chave);
  const contasServem = (conta) => !conta || [].concat(conta).every((c) => tem(c.coluna));
  const serve = (item) => contasServem(item.conta) && tem(item.soma);

  const fixasAntes = relatorio.colunasFixas ?? 0;
  return {
    ...relatorio,
    colunas,
    colunasFixas:
      relatorio.colunasFixas === undefined
        ? undefined
        : relatorio.colunas.slice(0, fixasAntes).filter((c) => colunas.includes(c)).length,
    resumo: relatorio.resumo?.filter(serve),
    agrupamentos: relatorio.agrupamentos
      ?.filter((a) => tem(a.coluna))
      .map((a) => (a.extra && !serve(a.extra) ? { ...a, extra: undefined } : a)),
    quadros: relatorio.quadros
      ?.map((q) => ({ ...q, linhas: q.linhas.filter((l) => l.contas.every((c) => tem(c.coluna))) }))
      .filter((q) => q.linhas.length),
    graficos: relatorio.graficos?.filter((g) => tem(g.categorias) && tem(g.valores)),
  };
}
