// Partes comuns dos relatórios em PDF (lib/relatorio.js) e em Excel
// (lib/relatorio-excel.js). Sem nada do navegador, para dar para testar no Node.

export const AZUL = '#0069A8'; // o azul do logo (e da cor principal do sistema)
export const TEXTO = '#1F2933';
export const CINZA = '#5F6B7A';
export const BORDA = '#D5DBE3';
export const FUNDO_CLARO = '#F5F7FA';
export const FUNDO_DESTAQUE = '#FDECEA';
export const BORDA_DESTAQUE = '#F3B8B1';
export const TEXTO_DESTAQUE = '#B42318';
// cor padrão das barras dos gráficos (--grafico-azul do main.css)
export const COR_GRAFICO = '#3193B4';

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------

// Colunas de data guardam o DIA do calendário como meia-noite em UTC: é assim
// que o Excel grava datas, e o PDF mostra com timeZone UTC.

// Para campos com data e hora (ex.: data_entrega): o dia no horário do
// computador de quem gera (Brasília), e não o dia em UTC.
export function diaDeDataHora(valor) {
  if (!valor) return null;
  const data = new Date(valor);
  return new Date(Date.UTC(data.getFullYear(), data.getMonth(), data.getDate()));
}

// Para campos só de data (DATE no banco, ex.: previsao_devolucao), que a API
// já manda como meia-noite em UTC ("2026-12-20T00:00:00.000Z").
export function diaDeData(valor) {
  if (!valor) return null;
  return new Date(`${String(valor).slice(0, 10)}T00:00:00Z`);
}

export function dataHoraPorExtenso(data) {
  const dia = data.toLocaleDateString('pt-BR');
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

// ex.: relatorio_entrega_notebooks_2026-12-10.pdf (nomes curtos, com "_" e
// sem acento; a data no fim evita substituir o arquivo de outro dia)
export function nomeDoArquivo(base, extensao, agora = new Date()) {
  return `${base}_${agora.toLocaleDateString('sv-SE')}.${extensao}`;
}

export function textoDosFiltros(filtros) {
  if (!filtros) return null;
  if (!filtros.length) return 'nenhum';
  return filtros.map((f) => `${f.rotulo}: ${f.valor}`).join('; ');
}

export function alinhamento(coluna) {
  return coluna.alinhar ?? (coluna.tipo === 'numero' ? 'direita' : 'esquerda');
}

// Valor de uma coluna numa linha ('' e undefined viram null).
export function valorDaColuna(coluna, linha) {
  const valor = coluna.valor(linha);
  return valor === undefined || valor === '' ? null : valor;
}

// ---------------------------------------------------------------------------
// Contagens do resumo e dos agrupamentos
// ---------------------------------------------------------------------------

// As contagens são as mesmas que o Excel faz com CONT.SES (COUNTIFS): texto
// sem diferença entre maiúsculas e minúsculas.
export function mesmoValor(a, b) {
  if (a === null || a === undefined) return b === null || b === undefined;
  if (b === null || b === undefined) return false;
  if (typeof a === 'string' || typeof b === 'string') {
    return String(a).toLocaleLowerCase('pt-BR') === String(b).toLocaleLowerCase('pt-BR');
  }
  return a === b;
}

export function colunaPorChave(relatorio, chave) {
  const coluna = relatorio.colunas.find((c) => c.chave === chave);
  if (!coluna) throw new Error(`Relatório sem a coluna "${chave}".`);
  return coluna;
}

// condicoes = [{ coluna: 'situacao', igual: 'Atrasado' }, ...]
export function contar(relatorio, condicoes) {
  const colunas = condicoes.map((c) => colunaPorChave(relatorio, c.coluna));
  return relatorio.linhas.filter((linha) =>
    condicoes.every((c, i) => mesmoValor(valorDaColuna(colunas[i], linha), c.igual)),
  ).length;
}

// Soma de uma coluna de números (o que não é número conta como zero, como no
// Excel), só nas linhas que atendem às condições (= SOMASES / SUMIFS).
export function somar(relatorio, chave, condicoes = []) {
  const coluna = colunaPorChave(relatorio, chave);
  const colunas = condicoes.map((c) => colunaPorChave(relatorio, c.coluna));
  return relatorio.linhas.reduce((total, linha) => {
    if (!condicoes.every((c, i) => mesmoValor(valorDaColuna(colunas[i], linha), c.igual)))
      return total;
    const valor = valorDaColuna(coluna, linha);
    return typeof valor === 'number' && Number.isFinite(valor) ? total + valor : total;
  }, 0);
}

// Os cartões do resumo, com o valor calculado.
//   { rotulo, total: true }                       = quantas linhas a lista tem
//   { rotulo, conta: { coluna, igual } }          = quantas linhas têm esse valor
//   { rotulo, soma: 'coluna' }                    = a soma de uma coluna de números
//   { rotulo, valor }                             = um valor pronto
//   percentual: true  mostra "N% do total" (Excel; só com conta)
//   alerta: true      número em vermelho quando for maior que zero
export function itensDoResumo(relatorio) {
  return (relatorio.resumo ?? []).map((item) => {
    let valor = item.valor;
    if (item.total) valor = relatorio.linhas.length;
    else if (item.conta) valor = contar(relatorio, [item.conta]);
    else if (item.soma) valor = somar(relatorio, item.soma);
    return { ...item, valor };
  });
}

// A coluna extra de um agrupamento numa categoria: uma contagem
// (extra.conta) ou a soma de uma coluna de números (extra.soma).
function valorDoExtra(relatorio, agrupamento, valor) {
  const { extra } = agrupamento;
  if (!extra) return null;
  const daCategoria = { coluna: agrupamento.coluna, igual: valor };
  return extra.soma
    ? somar(relatorio, extra.soma, [daCategoria])
    : contar(relatorio, [daCategoria, extra.conta]);
}

// As categorias de um agrupamento, na ordem de `categorias` (mesmo as que
// ficaram com zero, a não ser com mostrarVazias: false) e depois as que só
// aparecem nos dados, da maior para a menor. Valor vazio vira "Sem informação",
// ou fica de fora com ignorarVazias: true (ex.: o motivo, que só os inativos têm).
export const SEM_INFORMACAO = 'Sem informação';
export function categoriasDoAgrupamento(relatorio, agrupamento) {
  const coluna = colunaPorChave(relatorio, agrupamento.coluna);
  const categorias = (agrupamento.categorias ?? []).map((valor) => ({ valor }));
  for (const linha of relatorio.linhas) {
    const valor = valorDaColuna(coluna, linha);
    if (valor === null && agrupamento.ignorarVazias) continue;
    if (!categorias.some((c) => mesmoValor(c.valor, valor))) categorias.push({ valor, novo: true });
  }
  const resultado = categorias.map(({ valor, novo }) => ({
    valor,
    rotulo: valor === null ? SEM_INFORMACAO : String(valor),
    novo,
    quantidade: contar(relatorio, [{ coluna: agrupamento.coluna, igual: valor }]),
    extra: valorDoExtra(relatorio, agrupamento, valor),
  }));
  const fixas = resultado.filter(
    (c) => !c.novo && (agrupamento.mostrarVazias !== false || c.quantidade > 0),
  );
  const novas = resultado
    .filter((c) => c.novo)
    .sort((a, b) => b.quantidade - a.quantidade || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  return [...fixas, ...novas];
}

// Quadros: tabelas do Resumo (só no Excel) em que cada linha tem as suas
// próprias contagens. Ex.: uma linha por material, contando Recebido e
// Pendente na coluna daquele material.
//   { titulo, rotulo: 'Material', colunas: ['Receberam', 'Faltam'],
//     percentual: '% receberam',      (opcional) 1ª coluna ÷ soma das colunas
//     linhas: [{ rotulo, contas: [{ coluna, igual }, ...] }] }  uma conta por coluna
export function linhasDoQuadro(relatorio, quadro) {
  return quadro.linhas.map((linha) => {
    const valores = linha.contas.map((conta) => contar(relatorio, [conta]));
    const soma = valores.reduce((s, v) => s + v, 0);
    return { ...linha, valores, percentual: soma ? valores[0] / soma : 0 };
  });
}
