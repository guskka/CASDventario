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
  linhasDoQuadro,
  SEM_INFORMACAO,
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
//                    mostrarVazias?: false,      esconde as categorias com zero
//                    ignorarVazias?: true,       sem a categoria "Sem informação"
//                    percentualDoTotal?: false,  sem a coluna "% do total"
//                    extra?: { titulo, conta: { coluna, igual },
//                              percentual?: true },  + coluna "% <extra>" = extra ÷ quantidade
//                          | { titulo, soma: 'coluna' },  soma da coluna em cada categoria
//                    grafico?: false | { cores: { categoria: '#hex' } } }]
//   quadros: [...]   tabelas com uma linha por item (ver linhasDoQuadro em
//                    lib/relatorio-comum.js), ex.: receberam × faltam por material
//   graficos: [{ titulo, categorias: 'coluna', valores: 'coluna', cor? }]
//                    uma barra por linha da lista (ex.: disponíveis por material)
//   A tabela de cada agrupamento ou quadro cabe em 4 colunas: o nome e até 3 números.
//
// A primeira coluna da lista precisa estar preenchida em toda linha (ela conta
// o total).

const SEPARADOR = { cor: '#FFFFFF', tipo: 'thick' }; // o "vão" entre os cartões
const LINHA_FINA = { cor: '#E1E6EC' };

// tabelas do Resumo: as linhas e a linha "Total"
const CORPO_TABELA = { cor: TEXTO, vertical: 'center', borda: { baixo: LINHA_FINA }, recuo: 1 };
const TOTAL_TABELA = {
  negrito: true,
  cor: TEXTO,
  fundo: FUNDO_CLARO,
  vertical: 'center',
  borda: { cima: { cor: CINZA }, baixo: { cor: BORDA } },
  recuo: 1,
};
const TITULO_SECAO = { negrito: true, tamanho: 13, cor: TEXTO, vertical: 'center' };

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

// Nome na 1ª coluna das tabelas do Resumo (B, largura 22; cabem ~26 letras
// comuns, ex.: "Kit Poliedro Vol. 1 (2026)"): nome comprido
// quebra em duas linhas, numa linha mais alta, em vez de ser cortado.
const CABE_NA_COLUNA = 26;
const alturaDoNome = (texto) => (String(texto).length > CABE_NA_COLUNA ? 30 : 20);

export function planilhaDoRelatorio(relatorio, { autor, agora = new Date() } = {}) {
  const livro = new Livro({ fonte: 'Calibri', tamanho: 11 });
  const temResumo = Boolean(
    relatorio.resumo?.length ||
    relatorio.agrupamentos?.length ||
    relatorio.quadros?.length ||
    relatorio.graficos?.length,
  );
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
  const criterios = (condicoes) =>
    condicoes.map((c) => `${faixaDaChave(c.coluna)},${criterio(c.igual)}`).join(',');
  const formulaConta = (condicoes) => `COUNTIFS(${criterios(condicoes)})`;
  // soma de uma coluna de números nas linhas que atendem às condições
  const formulaSoma = (chave, condicoes = []) =>
    condicoes.length
      ? `SUMIFS(${faixaDaChave(chave)},${criterios(condicoes)})`
      : `SUM(${faixaDaChave(chave)})`;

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
  lista.tabela({
    nome: relatorio.aba ?? 'Lista',
    linha: 1,
    coluna: 1,
    titulos,
    linhas: linhas.length,
  });
  lista.congelar(1, relatorio.colunasFixas ?? 0);
  lista.configurarImpressao({ paisagem: relatorio.paisagem, repetirTitulos: true, rodape });

  if (!resumo) return livro.gerar({ titulo: relatorio.titulo, autor, criadoEm: agora });

  // ----------------------------------------------------------------- resumo
  // Colunas: A = margem, B a E = cartões e tabelas, F = vão, G a N = gráficos.
  resumo.largura(1, 2);
  for (let c = 2; c <= 5; c += 1) resumo.largura(c, 22);
  resumo.largura(6, 3);
  for (let c = 7; c <= 14; c += 1) resumo.largura(c, 10);

  resumo.escrever(1, 2, relatorio.titulo, {
    negrito: true,
    tamanho: 18,
    cor: TEXTO,
    vertical: 'center',
  });
  resumo.altura(1, 32);
  let linha = 2;
  if (relatorio.descricao) {
    resumo.escrever(linha, 2, relatorio.descricao, { cor: CINZA });
    linha += 1;
  }
  const sobre = [
    `Gerado em ${dataHoraPorExtenso(agora)} por ${autor || 'usuário não identificado'}`,
  ];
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
      else if (item.soma) valor = { formula: formulaSoma(item.soma), resultado: item.valor };
      const vermelho = item.alerta && item.valor > 0;
      resumo.escrever(linha, coluna, item.rotulo, {
        ...caixa,
        cor: CINZA,
        tamanho: 10,
        vertical: 'bottom',
      });
      resumo.escrever(linha + 1, coluna, valor, {
        ...caixa,
        negrito: true,
        tamanho: 22,
        cor: vermelho ? TEXTO_DESTAQUE : TEXTO,
        vertical: 'center',
        formato: typeof item.valor === 'number' ? '#,##0' : undefined, // 1.234
      });
      const percentual =
        item.percentual && item.conta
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
    resumo.escrever(linha, 2, relatorio.vazio ?? 'Nada para mostrar.', {
      italico: true,
      cor: CINZA,
    });
    linha += 2;
  }

  // Agrupamentos: tabela à esquerda e gráfico à direita.
  for (const agrupamento of relatorio.agrupamentos ?? []) {
    const categorias = categoriasDoAgrupamento(relatorio, agrupamento);
    const colunaAgrupada = colunaPorChave(relatorio, agrupamento.coluna);
    const { extra } = agrupamento;
    const somaCategorias = categorias.reduce((s, c) => s + c.quantidade, 0);
    const somaExtra = categorias.reduce((s, c) => s + (c.extra ?? 0), 0);

    resumo.escrever(linha, 2, agrupamento.titulo, TITULO_SECAO);
    resumo.altura(linha, 24);
    const cabecalho = linha + 1;
    const primeira = cabecalho + 1;
    const linhaTotal = primeira + categorias.length;
    const soma = (coluna) =>
      categorias.length
        ? `SUM(${celula(primeira, coluna)}:${celula(linhaTotal - 1, coluna)})`
        : '0';
    // parte ÷ todo, sem dividir por zero
    const razao = (parte, todo, resultado) => ({
      formula: `IF(${todo}=0,0,${parte}/${todo})`,
      resultado,
    });
    const daCategoria = (c) => ({ coluna: agrupamento.coluna, igual: c.valor });

    // As colunas de números, a partir da C (a da quantidade, que vai para o
    // gráfico). valor(categoria, linha) = a célula de cada categoria;
    // total(coluna) = a da linha Total.
    const QTD = 3;
    const numeros = [
      {
        titulo: agrupamento.rotuloQuantidade ?? 'Quantidade',
        valor: (c) => ({ formula: formulaConta([daCategoria(c)]), resultado: c.quantidade }),
        total: (coluna) => ({ formula: soma(coluna), resultado: somaCategorias }),
      },
    ];
    if (agrupamento.percentualDoTotal !== false) {
      numeros.push({
        titulo: '% do total',
        formato: '0%',
        valor: (c, l) => razao(celula(l, QTD), formulaTotal, porcentagem(c.quantidade, total)),
        total: (coluna) => ({
          formula: soma(coluna),
          resultado: porcentagem(somaCategorias, total),
        }),
      });
    }
    if (extra) {
      const colunaExtra = QTD + numeros.length;
      numeros.push({
        titulo: extra.titulo,
        valor: (c) => ({
          formula: extra.soma
            ? formulaSoma(extra.soma, [daCategoria(c)])
            : formulaConta([daCategoria(c), extra.conta]),
          resultado: c.extra,
        }),
        total: (coluna) => ({ formula: soma(coluna), resultado: somaExtra }),
        formato: extra.soma ? '#,##0' : undefined,
      });
      if (extra.percentual) {
        // ex.: "% receberam" = receberam ÷ alunos da categoria
        numeros.push({
          titulo: `% ${extra.titulo.toLocaleLowerCase('pt-BR')}`,
          formato: '0%',
          valor: (c, l) =>
            razao(celula(l, colunaExtra), celula(l, QTD), porcentagem(c.extra, c.quantidade)),
          total: () =>
            razao(
              celula(linhaTotal, colunaExtra),
              celula(linhaTotal, QTD),
              porcentagem(somaExtra, somaCategorias),
            ),
        });
      }
    }
    if (numeros.length > 3) {
      throw new Error(`"${agrupamento.titulo}": a tabela do resumo cabe em 4 colunas (B a E).`);
    }

    resumo.escrever(cabecalho, 2, colunaAgrupada.titulo, {
      ...CABECALHO,
      alinhar: 'left',
      recuo: 1,
    });
    numeros.forEach((n, j) => {
      resumo.escrever(cabecalho, QTD + j, n.titulo, { ...CABECALHO, alinhar: 'right', recuo: 1 });
    });
    resumo.altura(cabecalho, 22);

    categorias.forEach((categoria, k) => {
      const l = primeira + k;
      resumo.altura(l, alturaDoNome(categoria.rotulo));
      resumo.escrever(l, 2, categoria.rotulo, { ...CORPO_TABELA, alinhar: 'left', quebrar: true });
      numeros.forEach((n, j) => {
        resumo.escrever(l, QTD + j, n.valor(categoria, l), {
          ...CORPO_TABELA,
          alinhar: 'right',
          formato: n.formato,
        });
      });
    });

    resumo.altura(linhaTotal, 20);
    resumo.escrever(linhaTotal, 2, 'Total', { ...TOTAL_TABELA, alinhar: 'left' });
    numeros.forEach((n, j) => {
      resumo.escrever(linhaTotal, QTD + j, n.total(QTD + j), {
        ...TOTAL_TABELA,
        alinhar: 'right',
        formato: n.formato,
      });
    });

    let fim = linhaTotal;
    if (agrupamento.grafico !== false && categorias.length) {
      const cores = agrupamento.grafico?.cores ?? {};
      const altura = Math.max(linhaTotal - linha + 1, 10);
      const aba = abaEmFormula(resumo.nome);
      resumo.grafico(
        { linha, coluna: 7 },
        { linha: linha + altura, coluna: 15 },
        {
          titulo: agrupamento.titulo,
          descricao: `${agrupamento.titulo}: ${categorias.map((c) => `${c.rotulo} ${c.quantidade}`).join(', ')}`,
          serie: agrupamento.rotuloQuantidade ?? 'Quantidade',
          categorias: {
            ref: `${aba}!$B$${primeira}:$B$${linhaTotal - 1}`,
            valores: categorias.map((c) => c.rotulo),
          },
          valores: {
            ref: `${aba}!$C$${primeira}:$C$${linhaTotal - 1}`,
            valores: categorias.map((c) => c.quantidade),
          },
          cor: COR_GRAFICO,
          cores: Object.keys(cores).length
            ? categorias.map((c) => cores[c.rotulo] ?? COR_GRAFICO)
            : undefined,
        },
      );
      fim = linha + altura;
    }
    linha = fim + 2;
  }

  // Quadros: uma linha por item, cada uma com as suas contagens (ex.: uma
  // linha por material, contando quem recebeu e quem falta).
  for (const quadro of relatorio.quadros ?? []) {
    const itensDoQuadro = linhasDoQuadro(relatorio, quadro);
    const n = quadro.colunas.length;
    const titulosDoQuadro = [...quadro.colunas, ...(quadro.percentual ? [quadro.percentual] : [])];
    if (titulosDoQuadro.length > 3) {
      throw new Error(`"${quadro.titulo}": a tabela do resumo cabe em 4 colunas (B a E).`);
    }
    resumo.escrever(linha, 2, quadro.titulo, TITULO_SECAO);
    resumo.altura(linha, 24);
    let cabecalho = linha + 1;
    if (quadro.nota) {
      resumo.escrever(cabecalho, 2, quadro.nota, { cor: CINZA, tamanho: 9 });
      cabecalho += 1;
    }
    resumo.escrever(cabecalho, 2, quadro.rotulo, { ...CABECALHO, alinhar: 'left', recuo: 1 });
    titulosDoQuadro.forEach((titulo, j) => {
      resumo.escrever(cabecalho, 3 + j, titulo, { ...CABECALHO, alinhar: 'right', recuo: 1 });
    });
    resumo.altura(cabecalho, 22);

    const primeira = cabecalho + 1;
    const linhaTotal = primeira + itensDoQuadro.length;
    // 1ª coluna ÷ soma das colunas da mesma linha
    const percentualDaLinha = (l, resultado) => {
      const todo = n === 1 ? celula(l, 3) : `SUM(${celula(l, 3)}:${celula(l, 2 + n)})`;
      return { formula: `IF(${todo}=0,0,${celula(l, 3)}/${todo})`, resultado };
    };
    itensDoQuadro.forEach((item, k) => {
      const l = primeira + k;
      resumo.altura(l, alturaDoNome(item.rotulo));
      resumo.escrever(l, 2, item.rotulo, { ...CORPO_TABELA, alinhar: 'left', quebrar: true });
      item.valores.forEach((valor, j) => {
        resumo.escrever(
          l,
          3 + j,
          { formula: formulaConta([item.contas[j]]), resultado: valor },
          {
            ...CORPO_TABELA,
            alinhar: 'right',
          },
        );
      });
      if (quadro.percentual) {
        resumo.escrever(l, 3 + n, percentualDaLinha(l, item.percentual), {
          ...CORPO_TABELA,
          alinhar: 'right',
          formato: '0%',
        });
      }
    });

    const totais = quadro.colunas.map((_, j) =>
      itensDoQuadro.reduce((s, item) => s + item.valores[j], 0),
    );
    const somaDosTotais = totais.reduce((s, t) => s + t, 0);
    resumo.altura(linhaTotal, 20);
    resumo.escrever(linhaTotal, 2, 'Total', { ...TOTAL_TABELA, alinhar: 'left' });
    totais.forEach((resultado, j) => {
      const formula = itensDoQuadro.length
        ? `SUM(${celula(primeira, 3 + j)}:${celula(linhaTotal - 1, 3 + j)})`
        : '0';
      resumo.escrever(
        linhaTotal,
        3 + j,
        { formula, resultado },
        { ...TOTAL_TABELA, alinhar: 'right' },
      );
    });
    if (quadro.percentual) {
      resumo.escrever(
        linhaTotal,
        3 + n,
        percentualDaLinha(linhaTotal, porcentagem(totais[0], somaDosTotais)),
        {
          ...TOTAL_TABELA,
          alinhar: 'right',
          formato: '0%',
        },
      );
    }
    linha = linhaTotal + 3;
  }

  // Gráficos direto da lista: uma barra por linha (ex.: disponíveis por
  // material). As barras acompanham a lista: filtrar a tabela esconde a barra.
  for (const grafico of relatorio.graficos ?? []) {
    if (!linhas.length) continue;
    const colunaCategoria = colunaPorChave(relatorio, grafico.categorias);
    const colunaValor = colunaPorChave(relatorio, grafico.valores);
    const nomes = linhas.map((l) => String(valorDaColuna(colunaCategoria, l) ?? SEM_INFORMACAO));
    const numeros = linhas.map((l) => {
      const valor = valorDaColuna(colunaValor, l);
      return typeof valor === 'number' && Number.isFinite(valor) ? valor : 0;
    });
    const altura = Math.max(12, Math.ceil(linhas.length * 1.5) + 4);
    resumo.grafico(
      { linha, coluna: 2 },
      { linha: linha + altura, coluna: 10 },
      {
        titulo: grafico.titulo,
        descricao: `${grafico.titulo}: ${nomes.map((nome, i) => `${nome} ${numeros[i]}`).join(', ')}`,
        serie: colunaValor.titulo,
        categorias: { ref: faixaDaChave(grafico.categorias), valores: nomes },
        valores: { ref: faixaDaChave(grafico.valores), valores: numeros },
        cor: grafico.cor ?? COR_GRAFICO,
      },
    );
    linha += altura + 2;
  }
  resumo.configurarImpressao({ paisagem: true, umaPagina: true, rodape });

  return livro.gerar({ titulo: relatorio.titulo, autor, criadoEm: agora });
}
