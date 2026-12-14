import { strToU8, zipSync } from 'fflate';

// Escreve arquivos .xlsx (Office Open XML) direto, sem biblioteca de planilha.
// Existe porque os relatórios em Excel (lib/relatorio-excel.js) precisam de
// coisas que o write-excel-file não faz: tabela de verdade do Excel (com os
// botões de filtro e ordenação), fórmulas e gráficos.
//
// Cada parte segue a ordem de elementos dos esquemas oficiais (ECMA-376,
// Transitional): o Excel recusa ("encontramos um problema...") o que estiver
// fora de ordem, mesmo que o LibreOffice abra.
//
// Uso:
//   const livro = new Livro();
//   const aba = livro.aba('Resumo', { grade: false });
//   aba.escrever(1, 1, 'Título', { negrito: true, tamanho: 16 });
//   aba.escrever(2, 1, { formula: 'SUM(B3:B9)', resultado: 42 });
//   const bytes = livro.gerar({ titulo, autor });   // Uint8Array
//
// Linhas e colunas começam em 1, como no Excel.

const NS = {
  main: 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rels: 'http://schemas.openxmlformats.org/package/2006/relationships',
  tipos: 'http://schemas.openxmlformats.org/package/2006/content-types',
  c: 'http://schemas.openxmlformats.org/drawingml/2006/chart',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  xdr: 'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing',
};
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const OFFICE = 'application/vnd.openxmlformats-officedocument';
const CABECALHO_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

// ---------------------------------------------------------------------------
// Ajudantes
// ---------------------------------------------------------------------------

// Caracteres que o XML não aceita (controle, exceto tab e quebra de linha).
// eslint-disable-next-line no-control-regex
const PROIBIDOS_NO_XML = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g;

function esc(texto) {
  return String(texto)
    .replace(PROIBIDOS_NO_XML, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function letraDaColuna(numero) {
  let letras = '';
  for (let n = numero; n > 0; n = Math.floor((n - 1) / 26)) {
    letras = String.fromCharCode(65 + ((n - 1) % 26)) + letras;
  }
  return letras;
}

// "C12"
export const celula = (linha, coluna) => `${letraDaColuna(coluna)}${linha}`;

// Nome da aba dentro de uma fórmula: 'Empréstimos em aberto'!$A$2:$A$9
export const abaEmFormula = (nome) => `'${nome.replace(/'/g, "''")}'`;

// Texto dentro de uma fórmula: "Atrasado" (aspas duplicadas por dentro).
export const textoEmFormula = (texto) => `"${String(texto).replace(/"/g, '""')}"`;

// Nome de aba válido no Excel: até 31 caracteres, sem : \ / ? * [ ] e sem
// apóstrofo nas pontas.
function nomeDeAbaValido(nome) {
  const limpo = String(nome)
    .replace(/[:\\/?*[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^'+|'+$/g, '')
    .trim()
    .slice(0, 31)
    .trim();
  return limpo || 'Planilha';
}

// Nome de tabela válido: letras, números e _, começando por letra.
function nomeDeTabelaValido(nome) {
  const partes = String(nome)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  return `Tabela${partes.join('')}`.slice(0, 200);
}

// Datas viram o número de dias desde 30/12/1899 (o "número de série" do
// Excel). A data já vem como meia-noite em UTC (ver lib/relatorio-comum.js).
function serialDaData(data) {
  return data.getTime() / 86400000 + 25569;
}

const cor = (hex) => `FF${hex.replace('#', '').toUpperCase()}`;
const corSemAlfa = (hex) => hex.replace('#', '').toUpperCase();

// ---------------------------------------------------------------------------
// Estilos (styles.xml)
// ---------------------------------------------------------------------------

// Formatos que já vêm no Excel (não precisam ser declarados).
const FORMATOS_PRONTOS = { General: 0, 0: 1, '0.00': 2, '#,##0': 3, '0%': 9 };

// estilo = {
//   negrito, italico, tamanho, cor: '#1F2933',
//   fundo: '#F5F7FA',
//   formato: 'dd/mm/yyyy' | '0%' | ...,
//   alinhar: 'left' | 'center' | 'right', vertical: 'top' | 'center' | 'bottom',
//   quebrar: true (quebra o texto em várias linhas), recuo: 1,
//   borda: { cima, baixo, esquerda, direita: { cor, tipo: 'thin' | 'medium' | 'thick' } },
// }
class Estilos {
  constructor(fonte) {
    this.fonte = fonte;
    this.fontes = [];
    this.fundos = [
      '<fill><patternFill patternType="none"/></fill>',
      '<fill><patternFill patternType="gray125"/></fill>',
    ];
    this.bordas = ['<border><left/><right/><top/><bottom/><diagonal/></border>'];
    this.formatos = [];
    this.xfs = [];
    this.indices = new Map();
    this.fonteXml({}); // fonte 0: a padrão da planilha
    this.indice({}); // estilo 0: o padrão
  }

  registrar(lista, xml) {
    const i = lista.indexOf(xml);
    if (i >= 0) return i;
    lista.push(xml);
    return lista.length - 1;
  }

  fonteXml(e) {
    return this.registrar(
      this.fontes,
      `<font>${e.negrito ? '<b/>' : ''}${e.italico ? '<i/>' : ''}` +
        `<sz val="${e.tamanho ?? this.fonte.tamanho}"/>` +
        `${e.cor ? `<color rgb="${cor(e.cor)}"/>` : ''}` +
        `<name val="${esc(this.fonte.nome)}"/><family val="2"/></font>`,
    );
  }

  fundoXml(e) {
    if (!e.fundo) return 0;
    return this.registrar(
      this.fundos,
      `<fill><patternFill patternType="solid"><fgColor rgb="${cor(e.fundo)}"/><bgColor indexed="64"/></patternFill></fill>`,
    );
  }

  bordaXml(e) {
    if (!e.borda) return 0;
    const lado = (nome, b) =>
      b
        ? `<${nome} style="${b.tipo ?? 'thin'}"><color rgb="${cor(b.cor)}"/></${nome}>`
        : `<${nome}/>`;
    const { esquerda, direita, cima, baixo } = e.borda;
    return this.registrar(
      this.bordas,
      `<border>${lado('left', esquerda)}${lado('right', direita)}${lado('top', cima)}${lado('bottom', baixo)}<diagonal/></border>`,
    );
  }

  formatoId(e) {
    const codigo = e.formato ?? 'General';
    if (codigo in FORMATOS_PRONTOS) return FORMATOS_PRONTOS[codigo];
    return 164 + this.registrar(this.formatos, codigo);
  }

  indice(estilo = {}) {
    const chave = JSON.stringify(estilo);
    if (this.indices.has(chave)) return this.indices.get(chave);
    const formato = this.formatoId(estilo);
    const fonte = this.fonteXml(estilo);
    const fundo = this.fundoXml(estilo);
    const borda = this.bordaXml(estilo);
    const alinhamento = [
      estilo.alinhar && `horizontal="${estilo.alinhar}"`,
      estilo.vertical && `vertical="${estilo.vertical}"`,
      estilo.quebrar && 'wrapText="1"',
      estilo.recuo && `indent="${estilo.recuo}"`,
    ].filter(Boolean);
    const xml =
      `<xf numFmtId="${formato}" fontId="${fonte}" fillId="${fundo}" borderId="${borda}" xfId="0"` +
      `${formato ? ' applyNumberFormat="1"' : ''}${fonte ? ' applyFont="1"' : ''}` +
      `${fundo ? ' applyFill="1"' : ''}${borda ? ' applyBorder="1"' : ''}` +
      (alinhamento.length
        ? ` applyAlignment="1"><alignment ${alinhamento.join(' ')}/></xf>`
        : '/>');
    const i = this.registrar(this.xfs, xml);
    this.indices.set(chave, i);
    return i;
  }

  xml() {
    const formatos = this.formatos.length
      ? `<numFmts count="${this.formatos.length}">${this.formatos
          .map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(f)}"/>`)
          .join('')}</numFmts>`
      : '';
    return (
      `${CABECALHO_XML}<styleSheet xmlns="${NS.main}">${formatos}` +
      `<fonts count="${this.fontes.length}">${this.fontes.join('')}</fonts>` +
      `<fills count="${this.fundos.length}">${this.fundos.join('')}</fills>` +
      `<borders count="${this.bordas.length}">${this.bordas.join('')}</borders>` +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      `<cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs>` +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '<dxfs count="0"/>' +
      '<tableStyles count="0" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"/>' +
      '</styleSheet>'
    );
  }
}

// ---------------------------------------------------------------------------
// Textos compartilhados (sharedStrings.xml)
// ---------------------------------------------------------------------------

class Textos {
  constructor() {
    this.lista = [];
    this.indices = new Map();
    this.usos = 0;
  }

  indice(texto) {
    this.usos += 1;
    if (!this.indices.has(texto)) {
      this.indices.set(texto, this.lista.length);
      this.lista.push(texto);
    }
    return this.indices.get(texto);
  }

  xml() {
    const itens = this.lista
      .map((t) => {
        const espacos = /^\s|\s$/.test(t) ? ' xml:space="preserve"' : '';
        return `<si><t${espacos}>${esc(t)}</t></si>`;
      })
      .join('');
    return `${CABECALHO_XML}<sst xmlns="${NS.main}" count="${this.usos}" uniqueCount="${this.lista.length}">${itens}</sst>`;
  }
}

// ---------------------------------------------------------------------------
// Gráfico de barras deitadas (chartN.xml)
// ---------------------------------------------------------------------------

// Texto de gráfico (DrawingML) numa cor e tamanho.
function propriedadesDeTexto({ tamanho, cor: corTexto, negrito }, fonte) {
  return (
    `<a:defRPr sz="${Math.round(tamanho * 100)}" b="${negrito ? 1 : 0}">` +
    `<a:solidFill><a:srgbClr val="${corSemAlfa(corTexto)}"/></a:solidFill>` +
    `<a:latin typeface="${esc(fonte)}"/></a:defRPr>`
  );
}

function blocoDeTexto(propriedades, fonte) {
  return (
    `<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>${propriedadesDeTexto(propriedades, fonte)}</a:pPr>` +
    '<a:endParaRPr lang="pt-BR"/></a:p></c:txPr>'
  );
}

const preenchimento = (hex) =>
  `<c:spPr><a:solidFill><a:srgbClr val="${corSemAlfa(hex)}"/></a:solidFill></c:spPr>`;

// grafico = {
//   titulo, serie: 'Empréstimos',
//   categorias: { ref: "'Resumo'!$B$12:$B$14", valores: ['Atrasado', ...] },
//   valores: { ref: "'Resumo'!$C$12:$C$14", valores: [3, 0, 6] },
//   cor: '#0069A8', cores: ['#B42318', ...] (uma por barra, opcional),
//   corTexto, corSecundaria, corBorda,
// }
function graficoXml(g, fonte) {
  const pontos = (lista) =>
    `<c:ptCount val="${lista.length}"/>${lista
      .map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`)
      .join('')}`;
  const barras = (g.cores ?? [])
    .map(
      (hex, i) =>
        `<c:dPt><c:idx val="${i}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/>${preenchimento(hex)}</c:dPt>`,
    )
    .join('');
  const textoPadrao = { tamanho: 10, cor: g.corSecundaria };
  return (
    `${CABECALHO_XML}<c:chartSpace xmlns:c="${NS.c}" xmlns:a="${NS.a}" xmlns:r="${NS.r}">` +
    '<c:date1904 val="0"/><c:lang val="pt-BR"/><c:roundedCorners val="0"/>' +
    '<c:chart>' +
    // título
    '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p>' +
    `<a:pPr>${propriedadesDeTexto({ tamanho: 12, cor: g.corTexto, negrito: true }, fonte)}</a:pPr>` +
    `<a:r><a:rPr lang="pt-BR" sz="1200" b="1"><a:solidFill><a:srgbClr val="${corSemAlfa(g.corTexto)}"/></a:solidFill>` +
    `<a:latin typeface="${esc(fonte)}"/></a:rPr><a:t>${esc(g.titulo)}</a:t></a:r>` +
    '</a:p></c:rich></c:tx><c:overlay val="0"/></c:title>' +
    '<c:autoTitleDeleted val="0"/>' +
    '<c:plotArea><c:layout/>' +
    '<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>' +
    '<c:ser><c:idx val="0"/><c:order val="0"/>' +
    `<c:tx><c:v>${esc(g.serie)}</c:v></c:tx>` +
    preenchimento(g.cor) +
    '<c:invertIfNegative val="0"/>' +
    barras +
    // o número no fim de cada barra (o eixo de valores fica escondido)
    '<c:dLbls><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' +
    blocoDeTexto({ tamanho: 10, cor: g.corTexto, negrito: true }, fonte) +
    '<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/>' +
    '<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>' +
    `<c:cat><c:strRef><c:f>${esc(g.categorias.ref)}</c:f><c:strCache>${pontos(g.categorias.valores)}</c:strCache></c:strRef></c:cat>` +
    `<c:val><c:numRef><c:f>${esc(g.valores.ref)}</c:f><c:numCache><c:formatCode>General</c:formatCode>${pontos(g.valores.valores)}</c:numCache></c:numRef></c:val>` +
    '</c:ser>' +
    '<c:gapWidth val="70"/><c:axId val="500000001"/><c:axId val="500000002"/></c:barChart>' +
    // eixo das categorias: a primeira em cima (maxMin), sem tracinhos
    '<c:catAx><c:axId val="500000001"/><c:scaling><c:orientation val="maxMin"/></c:scaling>' +
    '<c:delete val="0"/><c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="1"/>' +
    '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
    `<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="${corSemAlfa(g.corBorda)}"/></a:solidFill></a:ln></c:spPr>` +
    blocoDeTexto(textoPadrao, fonte) +
    '<c:crossAx val="500000002"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/>' +
    '<c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/></c:catAx>' +
    // eixo dos valores: escondido, começando no zero
    '<c:valAx><c:axId val="500000002"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling>' +
    '<c:delete val="1"/><c:axPos val="t"/><c:numFmt formatCode="General" sourceLinked="1"/>' +
    '<c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>' +
    '<c:crossAx val="500000001"/><c:crosses val="autoZero"/><c:crossBetween val="between"/></c:valAx>' +
    '<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>' +
    '</c:plotArea><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart>' +
    `<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="${corSemAlfa(g.corBorda)}"/></a:solidFill></a:ln></c:spPr>` +
    blocoDeTexto(textoPadrao, fonte) +
    '</c:chartSpace>'
  );
}

// ---------------------------------------------------------------------------
// Aba
// ---------------------------------------------------------------------------

class Aba {
  constructor(livro, nome, opcoes) {
    this.livro = livro;
    this.nome = nome;
    this.grade = opcoes.grade ?? true;
    this.corDaAba = opcoes.cor;
    this.celulas = new Map(); // linha -> Map(coluna -> { valor, estilo })
    this.larguras = new Map();
    this.alturas = new Map();
    this.tabelas = [];
    this.graficos = [];
    this.congelado = null;
    this.impressao = null;
  }

  // valor: texto, número, Date, true/false, null, ou { formula, resultado }
  // (a fórmula vai sem o "=", e o resultado é o que aparece até recalcular).
  escrever(linha, coluna, valor, estilo) {
    if (!this.celulas.has(linha)) this.celulas.set(linha, new Map());
    this.celulas.get(linha).set(coluna, { valor, estilo });
  }

  largura(coluna, caracteres) {
    this.larguras.set(coluna, caracteres);
  }

  altura(linha, pontos) {
    this.alturas.set(linha, pontos);
  }

  // Deixa fixas as primeiras `linhas` e `colunas` ao rolar.
  congelar(linhas, colunas = 0) {
    this.congelado = { linhas, colunas };
  }

  // Tabela do Excel (com filtro e ordenação nos títulos). Os títulos precisam
  // já estar escritos na linha `linha`, um por coluna, sem repetir.
  tabela({ nome, linha, coluna, titulos, linhas, estilo = 'TableStyleMedium2' }) {
    this.tabelas.push({ nome, linha, coluna, titulos, linhas: Math.max(linhas, 1), estilo });
  }

  // Gráfico de barras deitadas, de (linha, coluna) até (linha, coluna).
  grafico(de, ate, grafico) {
    this.graficos.push({ de, ate, grafico });
  }

  // { paisagem, repetirTitulos: true (linha 1 em toda página), umaPagina: true
  //   (encolhe para caber numa folha só), rodape: 'texto à esquerda' (à direita
  //   sai sempre "Página X de Y") }
  configurarImpressao(impressao) {
    this.impressao = impressao;
  }

  xmlDaCelula(linha, coluna, { valor, estilo }) {
    const ref = celula(linha, coluna);
    const s = estilo ? ` s="${this.livro.estilos.indice(estilo)}"` : '';
    if (valor === null || valor === undefined || valor === '')
      return s ? `<c r="${ref}"${s}/>` : '';
    if (typeof valor === 'object' && 'formula' in valor) {
      const { formula, resultado } = valor;
      const f = `<f>${esc(formula)}</f>`;
      if (typeof resultado === 'number') return `<c r="${ref}"${s}>${f}<v>${resultado}</v></c>`;
      return `<c r="${ref}"${s} t="str">${f}<v>${esc(resultado ?? '')}</v></c>`;
    }
    if (valor instanceof Date) return `<c r="${ref}"${s}><v>${serialDaData(valor)}</v></c>`;
    if (typeof valor === 'number') {
      return Number.isFinite(valor)
        ? `<c r="${ref}"${s}><v>${valor}</v></c>`
        : `<c r="${ref}"${s}/>`;
    }
    if (typeof valor === 'boolean') return `<c r="${ref}"${s} t="b"><v>${valor ? 1 : 0}</v></c>`;
    const texto = String(valor).replace(PROIBIDOS_NO_XML, '');
    return `<c r="${ref}"${s} t="s"><v>${this.livro.textos.indice(texto)}</v></c>`;
  }

  // Monta o XML da aba; `partes` recebe as tabelas e os gráficos dela.
  xml(indice, ativa, partes) {
    const rels = [];
    const linhas = [...this.celulas.keys(), ...this.alturas.keys()];
    const ultimaLinha = Math.max(1, ...linhas);
    let ultimaColuna = 1;
    for (const colunas of this.celulas.values())
      ultimaColuna = Math.max(ultimaColuna, ...colunas.keys());

    const sheetPr =
      this.corDaAba || this.impressao
        ? `<sheetPr>${this.corDaAba ? `<tabColor rgb="${cor(this.corDaAba)}"/>` : ''}` +
          `${this.impressao ? '<pageSetUpPr fitToPage="1"/>' : ''}</sheetPr>`
        : '';

    let painel = '';
    if (this.congelado && (this.congelado.linhas || this.congelado.colunas)) {
      const { linhas: l, colunas: c } = this.congelado;
      const qual = l && c ? 'bottomRight' : l ? 'bottomLeft' : 'topRight';
      const inicio = celula(l + 1, c + 1);
      painel =
        `<pane${c ? ` xSplit="${c}"` : ''}${l ? ` ySplit="${l}"` : ''} topLeftCell="${inicio}" activePane="${qual}" state="frozen"/>` +
        `<selection pane="${qual}" activeCell="${inicio}" sqref="${inicio}"/>`;
    }
    const visao =
      `<sheetViews><sheetView${this.grade ? '' : ' showGridLines="0"'}${ativa ? ' tabSelected="1"' : ''} workbookViewId="0">` +
      `${painel}</sheetView></sheetViews>`;

    const colunas = [...this.larguras.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([c, largura]) => `<col min="${c}" max="${c}" width="${largura}" customWidth="1"/>`)
      .join('');

    const dados = [...new Set(linhas)]
      .sort((a, b) => a - b)
      .map((l) => {
        const altura = this.alturas.has(l) ? ` ht="${this.alturas.get(l)}" customHeight="1"` : '';
        const conteudo = [...(this.celulas.get(l) ?? new Map()).entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([c, dado]) => this.xmlDaCelula(l, c, dado))
          .join('');
        return `<row r="${l}"${altura}>${conteudo}</row>`;
      })
      .join('');

    let impressao = '';
    if (this.impressao) {
      const { paisagem, rodape, umaPagina } = this.impressao;
      // No rodapé, "&" é comando (&P = página, &N = total de páginas, &8 =
      // fonte tamanho 8); um "&" do texto precisa virar "&&".
      const texto = rodape ? `&L&8${rodape.replace(/&/g, '&&')}` : '';
      impressao =
        '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/>' +
        `<pageSetup paperSize="9" orientation="${paisagem ? 'landscape' : 'portrait'}" ` +
        `fitToWidth="1" fitToHeight="${umaPagina ? 1 : 0}"/>` +
        `<headerFooter><oddFooter>${esc(`${texto}&R&8Página &P de &N`)}</oddFooter></headerFooter>`;
    }

    let desenho = '';
    if (this.graficos.length) {
      const id = `rId${rels.length + 1}`;
      const numero = partes.novoDesenho(this.graficos);
      rels.push({ id, tipo: `${REL}/drawing`, alvo: `../drawings/drawing${numero}.xml` });
      desenho = `<drawing r:id="${id}"/>`;
    }

    let tabelas = '';
    if (this.tabelas.length) {
      const ids = this.tabelas.map((t) => {
        const id = `rId${rels.length + 1}`;
        const numero = partes.novaTabela(t);
        rels.push({ id, tipo: `${REL}/table`, alvo: `../tables/table${numero}.xml` });
        return id;
      });
      tabelas = `<tableParts count="${ids.length}">${ids.map((id) => `<tablePart r:id="${id}"/>`).join('')}</tableParts>`;
    }

    const xml =
      `${CABECALHO_XML}<worksheet xmlns="${NS.main}" xmlns:r="${NS.r}">${sheetPr}` +
      `<dimension ref="A1:${celula(ultimaLinha, ultimaColuna)}"/>${visao}` +
      '<sheetFormatPr defaultRowHeight="15"/>' +
      `${colunas ? `<cols>${colunas}</cols>` : ''}<sheetData>${dados}</sheetData>` +
      `${impressao}${desenho}${tabelas}</worksheet>`;
    return { xml, rels, indice };
  }
}

// ---------------------------------------------------------------------------
// Livro (o arquivo .xlsx)
// ---------------------------------------------------------------------------

export class Livro {
  constructor({ fonte = 'Calibri', tamanho = 11 } = {}) {
    this.fonte = { nome: fonte, tamanho };
    this.estilos = new Estilos(this.fonte);
    this.textos = new Textos();
    this.abas = [];
  }

  // opcoes: { grade: false (sem as linhas de grade), cor: '#0069A8' (cor da aba) }
  aba(nome, opcoes = {}) {
    let valido = nomeDeAbaValido(nome);
    const usados = new Set(this.abas.map((a) => a.nome.toLowerCase()));
    for (let n = 2; usados.has(valido.toLowerCase()); n += 1) {
      valido = `${nomeDeAbaValido(nome).slice(0, 27)} (${n})`;
    }
    const aba = new Aba(this, valido, opcoes);
    this.abas.push(aba);
    return aba;
  }

  // Retorna o arquivo pronto (Uint8Array). A primeira aba é a que abre.
  gerar({ titulo, autor, criadoEm = new Date() } = {}) {
    const arquivos = {};
    const tipos = []; // [caminho, content type]
    const tabelas = [];
    const desenhos = [];
    const graficos = [];
    const nomesDeTabela = new Set();

    const partes = {
      novaTabela: (t) => {
        let nome = nomeDeTabelaValido(t.nome);
        for (let n = 2; nomesDeTabela.has(nome.toLowerCase()); n += 1)
          nome = `${nomeDeTabelaValido(t.nome)}${n}`;
        nomesDeTabela.add(nome.toLowerCase());
        tabelas.push({ ...t, nomeValido: nome });
        return tabelas.length;
      },
      novoDesenho: (lista) => {
        desenhos.push(lista);
        return desenhos.length;
      },
    };

    const abas = this.abas.map((aba, i) => aba.xml(i, i === 0, partes));

    abas.forEach(({ xml, rels }, i) => {
      arquivos[`xl/worksheets/sheet${i + 1}.xml`] = xml;
      tipos.push([`/xl/worksheets/sheet${i + 1}.xml`, `${OFFICE}.spreadsheetml.worksheet+xml`]);
      if (rels.length) arquivos[`xl/worksheets/_rels/sheet${i + 1}.xml.rels`] = relacoes(rels);
    });

    tabelas.forEach((t, i) => {
      const fim = celula(t.linha + t.linhas, t.coluna + t.titulos.length - 1);
      const area = `${celula(t.linha, t.coluna)}:${fim}`;
      arquivos[`xl/tables/table${i + 1}.xml`] =
        `${CABECALHO_XML}<table xmlns="${NS.main}" id="${i + 1}" name="${t.nomeValido}" displayName="${t.nomeValido}" ` +
        `ref="${area}" totalsRowShown="0"><autoFilter ref="${area}"/>` +
        `<tableColumns count="${t.titulos.length}">${t.titulos
          .map((titulo, j) => `<tableColumn id="${j + 1}" name="${esc(titulo)}"/>`)
          .join('')}</tableColumns>` +
        `<tableStyleInfo name="${t.estilo}" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>`;
      tipos.push([`/xl/tables/table${i + 1}.xml`, `${OFFICE}.spreadsheetml.table+xml`]);
    });

    const corpoDosGraficos = { corTexto: '#1F2933', corSecundaria: '#5F6B7A', corBorda: '#D5DBE3' };
    desenhos.forEach((lista, i) => {
      const ancoras = lista.map(({ de, ate, grafico }) => {
        graficos.push(grafico);
        const n = graficos.length;
        arquivos[`xl/charts/chart${n}.xml`] = graficoXml(
          { ...corpoDosGraficos, ...grafico },
          this.fonte.nome,
        );
        tipos.push([`/xl/charts/chart${n}.xml`, `${OFFICE}.drawingml.chart+xml`]);
        const ponto = (p) =>
          `<xdr:col>${p.coluna - 1}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${p.linha - 1}</xdr:row><xdr:rowOff>0</xdr:rowOff>`;
        return {
          rel: { id: `rId${n}`, tipo: `${REL}/chart`, alvo: `../charts/chart${n}.xml` },
          xml:
            `<xdr:twoCellAnchor editAs="oneCell"><xdr:from>${ponto(de)}</xdr:from><xdr:to>${ponto(ate)}</xdr:to>` +
            '<xdr:graphicFrame macro="">' +
            `<xdr:nvGraphicFramePr><xdr:cNvPr id="${n + 1}" name="Gráfico ${n}" descr="${esc(grafico.descricao ?? grafico.titulo)}"/>` +
            '<xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>' +
            '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>' +
            `<a:graphic><a:graphicData uri="${NS.c}"><c:chart xmlns:c="${NS.c}" r:id="rId${n}"/></a:graphicData></a:graphic>` +
            '</xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>',
        };
      });
      arquivos[`xl/drawings/drawing${i + 1}.xml`] =
        `${CABECALHO_XML}<xdr:wsDr xmlns:xdr="${NS.xdr}" xmlns:a="${NS.a}" xmlns:r="${NS.r}">` +
        `${ancoras.map((a) => a.xml).join('')}</xdr:wsDr>`;
      arquivos[`xl/drawings/_rels/drawing${i + 1}.xml.rels`] = relacoes(ancoras.map((a) => a.rel));
      tipos.push([`/xl/drawings/drawing${i + 1}.xml`, `${OFFICE}.drawing+xml`]);
    });

    // Títulos da lista repetidos em toda página impressa.
    const nomesDefinidos = this.abas
      .map((aba, i) =>
        aba.impressao?.repetirTitulos
          ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">${esc(abaEmFormula(aba.nome))}!$1:$1</definedName>`
          : '',
      )
      .join('');

    arquivos['xl/workbook.xml'] =
      `${CABECALHO_XML}<workbook xmlns="${NS.main}" xmlns:r="${NS.r}"><workbookPr/>` +
      '<bookViews><workbookView activeTab="0"/></bookViews>' +
      `<sheets>${this.abas
        .map((aba, i) => `<sheet name="${esc(aba.nome)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join('')}</sheets>` +
      `${nomesDefinidos ? `<definedNames>${nomesDefinidos}</definedNames>` : ''}` +
      // recalcula as fórmulas ao abrir (os resultados gravados valem até lá)
      '<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>';
    arquivos['xl/_rels/workbook.xml.rels'] = relacoes([
      ...this.abas.map((_, i) => ({
        id: `rId${i + 1}`,
        tipo: `${REL}/worksheet`,
        alvo: `worksheets/sheet${i + 1}.xml`,
      })),
      { id: `rId${this.abas.length + 1}`, tipo: `${REL}/styles`, alvo: 'styles.xml' },
      { id: `rId${this.abas.length + 2}`, tipo: `${REL}/sharedStrings`, alvo: 'sharedStrings.xml' },
    ]);
    // estilos e textos por último: as abas acima é que os preenchem
    arquivos['xl/styles.xml'] = this.estilos.xml();
    arquivos['xl/sharedStrings.xml'] = this.textos.xml();

    arquivos['docProps/core.xml'] =
      `${CABECALHO_XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" ` +
      'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" ' +
      'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      `${titulo ? `<dc:title>${esc(titulo)}</dc:title>` : ''}${autor ? `<dc:creator>${esc(autor)}</dc:creator>` : ''}` +
      `<dcterms:created xsi:type="dcterms:W3CDTF">${criadoEm.toISOString().replace(/\.\d{3}Z$/, 'Z')}</dcterms:created>` +
      '</cp:coreProperties>';
    arquivos['docProps/app.xml'] =
      `${CABECALHO_XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties">` +
      '<Application>CASDventário</Application></Properties>';
    arquivos['_rels/.rels'] = relacoes([
      { id: 'rId1', tipo: `${REL}/officeDocument`, alvo: 'xl/workbook.xml' },
      {
        id: 'rId2',
        tipo: 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties',
        alvo: 'docProps/core.xml',
      },
      { id: 'rId3', tipo: `${REL}/extended-properties`, alvo: 'docProps/app.xml' },
    ]);

    tipos.push(
      ['/xl/workbook.xml', `${OFFICE}.spreadsheetml.sheet.main+xml`],
      ['/xl/styles.xml', `${OFFICE}.spreadsheetml.styles+xml`],
      ['/xl/sharedStrings.xml', `${OFFICE}.spreadsheetml.sharedStrings+xml`],
      ['/docProps/core.xml', 'application/vnd.openxmlformats-package.core-properties+xml'],
      ['/docProps/app.xml', `${OFFICE}.extended-properties+xml`],
    );
    const contentTypes =
      `${CABECALHO_XML}<Types xmlns="${NS.tipos}">` +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      `${tipos.map(([parte, tipo]) => `<Override PartName="${parte}" ContentType="${tipo}"/>`).join('')}</Types>`;

    // [Content_Types].xml primeiro, como o Excel grava.
    const zip = { '[Content_Types].xml': strToU8(contentTypes) };
    for (const [caminho, conteudo] of Object.entries(arquivos)) zip[caminho] = strToU8(conteudo);
    return zipSync(zip, { level: 6 });
  }
}

function relacoes(lista) {
  return `${CABECALHO_XML}<Relationships xmlns="${NS.rels}">${lista
    .map((r) => `<Relationship Id="${r.id}" Type="${r.tipo}" Target="${r.alvo}"/>`)
    .join('')}</Relationships>`;
}
