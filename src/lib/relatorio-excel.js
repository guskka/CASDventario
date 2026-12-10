import { abaEmFormula, celula, letraDaColuna, Livro, textoEmFormula } from './planilha-xlsx';
import {
  alinhamento,
  AZUL,
  BORDA,
  categoriasDoAgrupamento,
  CINZA,
  COR_GRAFICO,
  colunaPorChave,
  dataHoraPorExtenso,
  FUNDO_CLARO,
  FUNDO_DESTAQUE,
  itensDoResumo,
  TEXTO,
  TEXTO_DESTAQUE,
  textoDosFiltros,
  valorDaColuna,
} from './relatorio-comum';

// O relatório em Excel (item 19a, refeito a pedido da equipe em 10/12): uma
// planilha para trabalhar, no estilo do Dashboard, e não uma cópia do PDF.
//
//  - aba "Resumo" (a que abre): título, cartões com os totais e a porcentagem,
//    e uma tabela + gráfico de barras para cada agrupamento (ex.: por situação);
//  - aba da lista: uma Tabela do Excel de verdade, com filtro e ordenação nos
//    títulos, títulos e primeiras colunas fixos, linhas em destaque e datas e
//    números com o tipo certo.
//
// Os números do Resumo são fórmulas (CONT.SES sobre a lista): se alguém
// corrigir ou apagar uma linha da lista, o Resumo e os gráficos acompanham.
// Cada fórmula já vai com o resultado calculado aqui, para aparecer certo
// mesmo em visualizadores que não recalculam.
//
// Campos do relatório usados só aqui (ver lib/relatorio.js):
//   colunas[].chave       nome usado em resumo e agrupamentos
//   colunas[].excel=false coluna só do PDF
//   colunasFixas: 2       quantas colunas ficam paradas ao rolar para o lado
//   agrupamentos: [{ titulo, coluna, categorias?, rotuloQuantidade?,
//                    extra?: { titulo, conta: { coluna, igual } },
//                    grafico?: false | { cores: { categoria: '#hex' } } }]
//
// A primeira coluna da lista precisa estar preenchida em toda linha (ela conta
// o total).

const SEPARADOR = { cor: '#FFFFFF', tipo: 'thick' }; // o "vão" entre os cartões
const LINHA_FINA = { cor: '#E1E6EC' };

const CABECALHO = {
  negrito: true,
  cor: '#FFFFFF',
  fundo: AZUL,
  vertical: 'center',
  quebrar: true,
};

// Critério do CONT.SES que acha só o valor exato: * ? ~ deixam de ser curinga,
// e um texto começando com = < > não vira comparação.
function criterio(valor) {
  if (valor === null || valor === undefined) return '""';
  if (typeof valor === 'number') return String(valor);
  let texto = String(valor).replace(/[~*?]/g, '~$&');
  if (/^[=<>]/.test(texto)) texto = `=${texto}`;
  return textoEmFormula(texto);
}

// Títulos da tabela do Excel: sem repetir e nunca vazios.
function titulosUnicos(colunas) {
  const usados = new Set();
  return colunas.map((c, i) => {
    const base = String(c.titulo ?? '').trim() || `Coluna ${i + 1}`;
    let titulo = base;
    for (let n = 2; usados.has(titulo.toLowerCase()); n += 1) titulo = `${base} (${n})`;
    usados.add(titulo.toLowerCase());
    return titulo;
  });
}

const porcentagem = (parte, total) => (total ? parte / total : 0);

export function planilhaDoRelatorio(relatorio, { autor, agora = new Date() } = {}) {
  const livro = new Livro({ fonte: 'Calibri', tamanho: 11 });
  const temResumo = Boolean(relatorio.resumo?.length || relatorio.agrupamentos?.length);
  const resumo = temResumo ? livro.aba('Resumo', { grade: false, cor: AZUL }) : null;
  const lista = livro.aba(relatorio.aba ?? 'Lista');

  const colunas = relatorio.colunas.filter((c) => c.excel !== false);
  const linhas = relatorio.linhas;
  const rodape = `CASDventário · ${relatorio.titulo}`;

  // Faixa de uma coluna da lista para as fórmulas: 'Aba'!$J$2:$J$10
  const ultimaLinha = Math.max(linhas.length, 1) + 1;
  const faixa = (indice) => {
    const letra = letraDaColuna(indice + 1);
    return `${abaEmFormula(lista.nome)}!$${letra}$2:$${letra}$${ultimaLinha}`;
  };
  const faixaDaChave = (chave) => {
    const indice = colunas.indexOf(colunaPorChave(relatorio, chave));
    if (indice < 0) throw new Error(`A coluna "${chave}" precisa ir para o Excel.`);
    return faixa(indice);
  };
  const total = linhas.length;
  const formulaTotal = `COUNTA(${faixa(0)})`;
  const formulaConta = (condicoes) =>
    `COUNTIFS(${condicoes.map((c) => `${faixaDaChave(c.coluna)},${criterio(c.igual)}`).join(',')})`;

  // ------------------------------------------------------------------ lista
  const titulos = titulosUnicos(colunas);
  titulos.forEach((titulo, i) => {
    const direita = alinhamento(colunas[i]) === 'direita';
    lista.escrever(1, i + 1, titulo, {
      ...CABECALHO,
      alinhar: direita ? 'right' : 'left',
      recuo: direita ? 1 : undefined,
    });
    lista.largura(i + 1, colunas[i].largura ?? 16);
  });
  lista.altura(1, 30);
  linhas.forEach((linha, l) => {
    const destaque = Boolean(relatorio.destaque?.linha(linha));
    colunas.forEach((c, i) => {
      const direita = alinhamento(c) === 'direita';
      lista.escrever(l + 2, i + 1, valorDaColuna(c, linha), {
        cor: destaque && c.destacar ? TEXTO_DESTAQUE : TEXTO,
        negrito: destaque && c.destacar ? true : undefined,
        fundo: destaque ? FUNDO_DESTAQUE : undefined,
        alinhar: direita ? 'right' : 'left',
        // um respiro entre o número (à direita) e o texto da coluna seguinte
        recuo: direita ? 1 : undefined,
        vertical: 'center',
        formato: c.tipo === 'data' ? 'dd/mm/yyyy' : undefined,
        borda: { baixo: LINHA_FINA },
      });
    });
    lista.altura(l + 2, 18);
  });
  if (!linhas.length) {
    // a tabela fica com uma linha em branco, e o aviso logo abaixo dela
    lista.escrever(3, 1, relatorio.vazio ?? 'Nada para mostrar.', { italico: true, cor: CINZA });
  }
  lista.tabela({ nome: relatorio.aba ?? 'Lista', linha: 1, coluna: 1, titulos, linhas: linhas.length });
  lista.congelar(1, relatorio.colunasFixas ?? 0);
  lista.configurarImpressao({ paisagem: relatorio.paisagem, repetirTitulos: true, rodape });

  if (!resumo) return livro.gerar({ titulo: relatorio.titulo, autor, criadoEm: agora });

  // ----------------------------------------------------------------- resumo
  // Colunas: A = margem, B a E = cartões e tabelas, F = vão, G a N = gráficos.
  resumo.largura(1, 2);
  for (let c = 2; c <= 5; c += 1) resumo.largura(c, 22);
  resumo.largura(6, 3);
  for (let c = 7; c <= 14; c += 1) resumo.largura(c, 10);

  resumo.escrever(1, 2, relatorio.titulo, { negrito: true, tamanho: 18, cor: TEXTO, vertical: 'center' });
  resumo.altura(1, 32);
  let linha = 2;
  if (relatorio.descricao) {
    resumo.escrever(linha, 2, relatorio.descricao, { cor: CINZA });
    linha += 1;
  }
  const sobre = [`Gerado em ${dataHoraPorExtenso(agora)} por ${autor || 'usuário não identificado'}`];
  const filtros = textoDosFiltros(relatorio.filtros);
  if (filtros) sobre.push(`Filtros usados: ${filtros}`);
  sobre.push(`Lista completa na aba "${lista.nome}"`);
  resumo.escrever(linha, 2, sobre.join('  ·  '), { cor: CINZA, tamanho: 9 });
  linha += 2;

  // Cartões, até 4 por fileira.
  const itens = itensDoResumo(relatorio);
  for (let inicio = 0; inicio < itens.length; inicio += 4) {
    resumo.altura(linha, 20);
    resumo.altura(linha + 1, 36);
    resumo.altura(linha + 2, 20);
    itens.slice(inicio, inicio + 4).forEach((item, j) => {
      const coluna = 2 + j;
      const caixa = {
        fundo: FUNDO_CLARO,
        borda: { esquerda: SEPARADOR, direita: SEPARADOR },
        alinhar: 'left',
        recuo: 1,
      };
      let valor = item.valor;
      if (item.total) valor = { formula: formulaTotal, resultado: item.valor };
      else if (item.conta) valor = { formula: formulaConta([item.conta]), resultado: item.valor };
      else if (item.soma) valor = { formula: `SUM(${faixaDaChave(item.soma)})`, resultado: item.valor };
      const vermelho = item.alerta && item.valor > 0;
      resumo.escrever(linha, coluna, item.rotulo, { ...caixa, cor: CINZA, tamanho: 10, vertical: 'bottom' });
      resumo.escrever(linha + 1, coluna, valor, {
        ...caixa,
        negrito: true,
        tamanho: 22,
        cor: vermelho ? TEXTO_DESTAQUE : TEXTO,
        vertical: 'center',
        formato: typeof item.valor === 'number' ? '#,##0' : undefined, // 1.234
      });
      const percentual = item.percentual && item.conta
        ? {
            formula: `IF(${formulaTotal}=0,0,${celula(linha + 1, coluna)}/${formulaTotal})`,
            resultado: porcentagem(item.valor, total),
          }
        : null;
      resumo.escrever(linha + 2, coluna, percentual, {
        ...caixa,
        cor: CINZA,
        tamanho: 10,
        vertical: 'top',
        formato: '0%" do total"',
      });
    });
    linha += 4;
  }
  if (!linhas.length) {
    resumo.escrever(linha, 2, relatorio.vazio ?? 'Nada para mostrar.', { italico: true, cor: CINZA });
    linha += 2;
  }

  // Agrupamentos: tabela à esquerda e gráfico à direita.
  for (const agrupamento of relatorio.agrupamentos ?? []) {
    const categorias = categoriasDoAgrupamento(relatorio, agrupamento);
    const colunaAgrupada = colunaPorChave(relatorio, agrupamento.coluna);
    const temExtra = Boolean(agrupamento.extra);

    resumo.escrever(linha, 2, agrupamento.titulo, { negrito: true, tamanho: 13, cor: TEXTO, vertical: 'center' });
    resumo.altura(linha, 24);
    const cabecalho = linha + 1;
    const titulosDaTabela = [
      colunaAgrupada.titulo,
      agrupamento.rotuloQuantidade ?? 'Quantidade',
      '% do total',
      ...(temExtra ? [agrupamento.extra.titulo] : []),
    ];
    titulosDaTabela.forEach((titulo, j) => {
      resumo.escrever(cabecalho, 2 + j, titulo, { ...CABECALHO, alinhar: j ? 'right' : 'left', recuo: 1 });
    });
    resumo.altura(cabecalho, 22);

    const corpo = { cor: TEXTO, vertical: 'center', borda: { baixo: LINHA_FINA }, recuo: 1 };
    categorias.forEach((categoria, k) => {
      const l = cabecalho + 1 + k;
      resumo.altura(l, 20);
      resumo.escrever(l, 2, categoria.rotulo, { ...corpo, alinhar: 'left' });
      resumo.escrever(
        l,
        3,
        { formula: formulaConta([{ coluna: agrupamento.coluna, igual: categoria.valor }]), resultado: categoria.quantidade },
        { ...corpo, alinhar: 'right' },
      );
      resumo.escrever(
        l,
        4,
        {
          formula: `IF(${formulaTotal}=0,0,${celula(l, 3)}/${formulaTotal})`,
          resultado: porcentagem(categoria.quantidade, total),
        },
        { ...corpo, alinhar: 'right', formato: '0%' },
      );
      if (temExtra) {
        resumo.escrever(
          l,
          5,
          {
            formula: formulaConta([
              { coluna: agrupamento.coluna, igual: categoria.valor },
              agrupamento.extra.conta,
            ]),
            resultado: categoria.extra,
          },
          { ...corpo, alinhar: 'right' },
        );
      }
    });

    const linhaTotal = cabecalho + 1 + categorias.length;
    const somaCategorias = categorias.reduce((s, c) => s + c.quantidade, 0);
    const destaqueTotal = {
      negrito: true,
      cor: TEXTO,
      fundo: FUNDO_CLARO,
      vertical: 'center',
      borda: { cima: { cor: CINZA }, baixo: { cor: BORDA } },
      recuo: 1,
    };
    const soma = (coluna) =>
      categorias.length
        ? `SUM(${celula(cabecalho + 1, coluna)}:${celula(linhaTotal - 1, coluna)})`
        : '0';
    resumo.altura(linhaTotal, 20);
    resumo.escrever(linhaTotal, 2, 'Total', { ...destaqueTotal, alinhar: 'left' });
    resumo.escrever(linhaTotal, 3, { formula: soma(3), resultado: somaCategorias }, { ...destaqueTotal, alinhar: 'right' });
    resumo.escrever(
      linhaTotal,
      4,
      { formula: soma(4), resultado: porcentagem(somaCategorias, total) },
      { ...destaqueTotal, alinhar: 'right', formato: '0%' },
    );
    if (temExtra) {
      resumo.escrever(
        linhaTotal,
        5,
        { formula: soma(5), resultado: categorias.reduce((s, c) => s + c.extra, 0) },
        { ...destaqueTotal, alinhar: 'right' },
      );
    }

    let fim = linhaTotal;
    if (agrupamento.grafico !== false && categorias.length) {
      const cores = agrupamento.grafico?.cores ?? {};
      const altura = Math.max(linhaTotal - linha + 1, 10);
      const aba = abaEmFormula(resumo.nome);
      resumo.grafico({ linha, coluna: 7 }, { linha: linha + altura, coluna: 15 }, {
        titulo: agrupamento.titulo,
        descricao: `${agrupamento.titulo}: ${categorias.map((c) => `${c.rotulo} ${c.quantidade}`).join(', ')}`,
        serie: agrupamento.rotuloQuantidade ?? 'Quantidade',
        categorias: {
          ref: `${aba}!$B$${cabecalho + 1}:$B$${linhaTotal - 1}`,
          valores: categorias.map((c) => c.rotulo),
        },
        valores: {
          ref: `${aba}!$C$${cabecalho + 1}:$C$${linhaTotal - 1}`,
          valores: categorias.map((c) => c.quantidade),
        },
        cor: COR_GRAFICO,
        cores: Object.keys(cores).length ? categorias.map((c) => cores[c.rotulo] ?? COR_GRAFICO) : undefined,
      });
      fim = linha + altura;
    }
    linha = fim + 2;
  }
  resumo.configurarImpressao({ paisagem: true, umaPagina: true, rodape });

  return livro.gerar({ titulo: relatorio.titulo, autor, criadoEm: agora });
}
