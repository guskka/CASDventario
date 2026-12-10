import logoUrl from '@/assets/brand/casdventario-blue-logotype.svg';

import { usuarioLogado } from './api';

// Base dos relatórios em PDF e Excel (item 19a; também serve aos itens 18a,
// 18b, 19b e 20). Tudo é montado no navegador, e as bibliotecas (jsPDF e
// write-excel-file) só são baixadas na hora de gerar o arquivo.
//
// relatorio = {
//   titulo: 'Quem está com cada notebook',
//   descricao: 'Texto curto abaixo do título.',             (opcional)
//   arquivo: 'quem-esta-com-cada-notebook',  nome do arquivo (a data entra sozinha)
//   filtros: [{ rotulo: 'Situação', valor: 'Atrasados' }],  (opcional; [] = "nenhum")
//   resumo: [{ rotulo: 'Atrasados', valor: 3 }],            (opcional: os totais)
//   aba: 'Empréstimos',                       nome da aba da lista no Excel
//   paisagem: true,                           PDF e impressão do Excel deitados
//   colunas: [{
//     titulo: 'Aluno',
//     valor: (linha) => texto | número | Date | null,
//     tipo: 'texto' | 'numero' | 'data',      data = dia do calendário (diaDeData...)
//     largura: 30,                            largura no Excel, em caracteres
//     pdf: 40 | 'auto' | false,               largura no PDF em mm; false = só no Excel
//     alinhar: 'esquerda' | 'direita',        padrão: números à direita, o resto à esquerda
//     destacar: true,                         texto vermelho nas linhas em destaque
//   }],
//   linhas: [...],
//   destaque: { linha: (l) => true/false, legenda: 'Em vermelho: ...' },  (opcional)
//   vazio: 'Nenhum empréstimo em aberto.',    texto quando não há linhas
// }

const AZUL = '#0069A8'; // o azul do logo (e da cor principal do sistema)
const TEXTO = '#1F2933';
const CINZA = '#5F6B7A';
const BORDA = '#D5DBE3';
const FUNDO_CLARO = '#F5F7FA';
const FUNDO_DESTAQUE = '#FDECEA';
const BORDA_DESTAQUE = '#F3B8B1';
const TEXTO_DESTAQUE = '#B42318';

// Tamanho do logo (viewBox do SVG) e quantas vezes ele é ampliado na imagem.
const LOGO = { largura: 219, altura: 50, escala: 4 };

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

function dataHoraPorExtenso(data) {
  const dia = data.toLocaleDateString('pt-BR');
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}

// ex.: quem-esta-com-cada-notebook-2026-12-10.pdf
function nomeDoArquivo(base, extensao) {
  return `${base}-${new Date().toLocaleDateString('sv-SE')}.${extensao}`;
}

function quemGerou() {
  return usuarioLogado()?.nome_completo || 'usuário não identificado';
}

function textoDosFiltros(filtros) {
  if (!filtros) return null;
  if (!filtros.length) return 'nenhum';
  return filtros.map((f) => `${f.rotulo}: ${f.valor}`).join('; ');
}

function alinhamento(coluna) {
  return coluna.alinhar ?? (coluna.tipo === 'numero' ? 'direita' : 'esquerda');
}

// Texto de uma célula, como aparece no PDF.
function textoDaCelula(valor, tipo) {
  if (valor === null || valor === undefined || valor === '') return '';
  if (tipo === 'data') return valor.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  return String(valor);
}

// ---------------------------------------------------------------------------
// Logo: o SVG vira PNG (o PDF e o Excel não aceitam SVG)
// ---------------------------------------------------------------------------

let logoPronto = null;

function carregarLogo() {
  if (!logoPronto) {
    logoPronto = (async () => {
      const imagem = new Image();
      imagem.src = logoUrl;
      await imagem.decode();
      const tela = document.createElement('canvas');
      tela.width = LOGO.largura * LOGO.escala;
      tela.height = LOGO.altura * LOGO.escala;
      tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
      const blob = await new Promise((pronto) => tela.toBlob(pronto, 'image/png'));
      return { dataUrl: tela.toDataURL('image/png'), blob };
    })();
    logoPronto.catch(() => {
      logoPronto = null; // tenta de novo na próxima vez
    });
  }
  return logoPronto;
}

// Sem logo o relatório sai do mesmo jeito.
async function logoOuNada() {
  try {
    return await carregarLogo();
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

// As fontes padrão do PDF só têm os caracteres do Windows-1252, onde cabe todo
// o português. Qualquer outro caractere vira a letra sem acento, ou "?".
const EXTRAS_1252 = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
// letras que não se desmontam em "letra + acento"
const SEM_DECOMPOSICAO = { Ł: 'L', ł: 'l', Đ: 'D', đ: 'd', Ħ: 'H', ħ: 'h', ı: 'i', Ŧ: 'T', ŧ: 't' };
function textoPdf(texto) {
  return Array.from(String(texto ?? ''), (letra) => {
    const codigo = letra.codePointAt(0);
    if (
      letra === '\n' ||
      (codigo >= 0x20 && codigo <= 0x7e) ||
      (codigo >= 0xa0 && codigo <= 0xff) ||
      EXTRAS_1252.includes(letra)
    ) {
      return letra;
    }
    if (SEM_DECOMPOSICAO[letra]) return SEM_DECOMPOSICAO[letra];
    const semAcento = letra.normalize('NFKD').replace(/[̀-ͯ]/g, '');
    return /^[\x20-\x7e]+$/.test(semAcento) ? semAcento : '?';
  }).join('');
}

const MARGEM = 14; // mm

export async function baixarPdf(relatorio) {
  const [{ jsPDF }, { autoTable }, logo] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    logoOuNada(),
  ]);

  const doc = new jsPDF({
    orientation: relatorio.paisagem ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });
  const largura = doc.internal.pageSize.getWidth();
  const altura = doc.internal.pageSize.getHeight();
  const autor = quemGerou();
  const agora = new Date();
  doc.setProperties({
    title: textoPdf(relatorio.titulo),
    author: textoPdf(autor),
    creator: 'CASDventário',
  });

  // Cabeçalho: logo à esquerda, data e autor à direita, e uma linha azul.
  let y = MARGEM;
  if (logo) {
    const larguraLogo = 46;
    const alturaLogo = (larguraLogo * LOGO.altura) / LOGO.largura;
    // 'FAST': imagem comprimida (sem isso, o logo sozinho ocupa ~700 KB)
    doc.addImage(logo.dataUrl, 'PNG', MARGEM, y, larguraLogo, alturaLogo, 'logo', 'FAST');
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(CINZA);
  doc.text(textoPdf(`Gerado em ${dataHoraPorExtenso(agora)}`), largura - MARGEM, y + 4.5, { align: 'right' });
  doc.text(textoPdf(`por ${autor}`), largura - MARGEM, y + 9, { align: 'right' });
  y += 15;
  doc.setDrawColor(AZUL);
  doc.setLineWidth(0.6);
  doc.line(MARGEM, y, largura - MARGEM, y);

  // Título, descrição e filtros.
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(TEXTO);
  doc.text(textoPdf(relatorio.titulo), MARGEM, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(CINZA);
  const linhasTexto = [];
  if (relatorio.descricao) linhasTexto.push(relatorio.descricao);
  const filtros = textoDosFiltros(relatorio.filtros);
  if (filtros) linhasTexto.push(`Filtros usados: ${filtros}`);
  for (const texto of linhasTexto) {
    const partes = doc.splitTextToSize(textoPdf(texto), largura - 2 * MARGEM);
    y += 5;
    doc.text(partes, MARGEM, y);
    y += (partes.length - 1) * 4.2;
  }

  // Resumo: um cartão para cada total.
  if (relatorio.resumo?.length) {
    const larguraCartao = 44;
    const alturaCartao = 15;
    const espaco = 4;
    y += 5;
    let x = MARGEM;
    for (const item of relatorio.resumo) {
      if (x + larguraCartao > largura - MARGEM) {
        x = MARGEM;
        y += alturaCartao + espaco;
      }
      doc.setDrawColor(BORDA);
      doc.setFillColor(FUNDO_CLARO);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, y, larguraCartao, alturaCartao, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(TEXTO);
      doc.text(textoPdf(item.valor), x + 4, y + 7.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(CINZA);
      doc.text(textoPdf(item.rotulo), x + 4, y + 12);
      x += larguraCartao + espaco;
    }
    y += alturaCartao;
  }

  // Legenda do destaque, com um quadradinho da mesma cor das linhas.
  if (relatorio.destaque?.legenda) {
    y += 6;
    doc.setFillColor(FUNDO_DESTAQUE);
    doc.setDrawColor(BORDA_DESTAQUE);
    doc.rect(MARGEM, y - 3, 4, 4, 'FD');
    doc.setFontSize(8.5);
    doc.setTextColor(CINZA);
    doc.text(textoPdf(relatorio.destaque.legenda), MARGEM + 6, y);
  }

  // A lista.
  const colunas = relatorio.colunas.filter((c) => c.pdf !== false);
  const corpo = relatorio.linhas.map((linha) =>
    colunas.map((c) => textoPdf(textoDaCelula(c.valor(linha), c.tipo))),
  );
  const destacada = relatorio.linhas.map((linha) => Boolean(relatorio.destaque?.linha(linha)));
  autoTable(doc, {
    startY: y + 5,
    margin: { top: MARGEM, right: MARGEM, bottom: 16, left: MARGEM },
    head: [colunas.map((c) => textoPdf(c.titulo))],
    body: corpo.length
      ? corpo
      : [
          [
            {
              content: textoPdf(relatorio.vazio ?? 'Nada para mostrar.'),
              colSpan: colunas.length,
              styles: { halign: 'center', textColor: CINZA, fontStyle: 'italic' },
            },
          ],
        ],
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 1.8,
      textColor: TEXTO,
      lineColor: '#E1E6EC',
      lineWidth: 0.1,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: { fillColor: AZUL, textColor: '#FFFFFF', fontStyle: 'bold' },
    alternateRowStyles: { fillColor: '#F7F9FB' },
    columnStyles: Object.fromEntries(
      colunas.map((c, i) => [
        i,
        { cellWidth: c.pdf ?? 'auto', halign: alinhamento(c) === 'direita' ? 'right' : 'left' },
      ]),
    ),
    didParseCell: (dados) => {
      // o título de cada coluna fica alinhado com os valores dela
      if (dados.section === 'head') {
        dados.cell.styles.halign = alinhamento(colunas[dados.column.index]) === 'direita' ? 'right' : 'left';
      }
      if (dados.section === 'body' && corpo.length && destacada[dados.row.index]) {
        dados.cell.styles.fillColor = FUNDO_DESTAQUE;
        if (colunas[dados.column.index].destacar) {
          dados.cell.styles.textColor = TEXTO_DESTAQUE;
          dados.cell.styles.fontStyle = 'bold';
        }
      }
    },
  });

  // Rodapé em todas as páginas.
  const paginas = doc.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina += 1) {
    doc.setPage(pagina);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(CINZA);
    doc.text(textoPdf(`CASDventário · ${relatorio.titulo}`), MARGEM, altura - 8);
    doc.text(`Página ${pagina} de ${paginas}`, largura - MARGEM, altura - 8, { align: 'right' });
  }

  doc.save(nomeDoArquivo(relatorio.arquivo, 'pdf'));
}

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

// Célula da lista. Datas e números ficam com o tipo certo, para dar para
// ordenar e fazer contas no Excel.
function celulaExcel(valor, tipo, estilo = {}) {
  if (valor === null || valor === undefined || valor === '') {
    return { value: null, ...estilo };
  }
  if (tipo === 'data') return { value: valor, type: Date, format: 'dd/mm/yyyy', ...estilo };
  if (tipo === 'numero') return { value: valor, type: Number, ...estilo };
  return { value: String(valor), type: String, ...estilo };
}

const ALINHAR_EXCEL = { esquerda: 'left', direita: 'right' };

export async function baixarExcel(relatorio) {
  const [{ default: writeExcelFile }, logo] = await Promise.all([
    import('write-excel-file/browser'),
    logoOuNada(),
  ]);
  const aba = relatorio.aba ?? 'Lista';
  const rotulo = (valor) => ({ value: valor, fontWeight: 'bold', textColor: CINZA });

  // Aba 1, "Sobre o relatório": logo, título, quando, quem, filtros e o resumo.
  const sobre = [
    [{ value: null, height: 46 }], // espaço do logo
    [{ value: relatorio.titulo, fontWeight: 'bold', fontSize: 16, textColor: AZUL }],
  ];
  if (relatorio.descricao) sobre.push([{ value: relatorio.descricao, textColor: CINZA }]);
  sobre.push([]);
  sobre.push([rotulo('Gerado em'), { value: dataHoraPorExtenso(new Date()) }]);
  sobre.push([rotulo('Gerado por'), { value: quemGerou() }]);
  const filtros = textoDosFiltros(relatorio.filtros);
  if (filtros) sobre.push([rotulo('Filtros usados'), { value: filtros, wrap: true }]);
  if (relatorio.resumo?.length) {
    sobre.push([]);
    sobre.push([{ value: 'Resumo', fontWeight: 'bold', fontSize: 12, textColor: TEXTO }]);
    for (const item of relatorio.resumo) {
      const tipo = typeof item.valor === 'number' ? 'numero' : 'texto';
      sobre.push([
        { value: item.rotulo, borderColor: BORDA },
        celulaExcel(item.valor, tipo, { fontWeight: 'bold', align: 'left', borderColor: BORDA }),
      ]);
    }
  }
  sobre.push([]);
  if (relatorio.destaque?.legenda) {
    sobre.push([
      rotulo('Destaque'),
      { value: relatorio.destaque.legenda, backgroundColor: FUNDO_DESTAQUE },
    ]);
  }
  sobre.push([rotulo('A lista'), { value: `Está na aba "${aba}".` }]);

  // Aba 2: a lista, com os títulos fixos no topo.
  const colunas = relatorio.colunas;
  const titulos = colunas.map((c) => ({
    value: c.titulo,
    fontWeight: 'bold',
    textColor: '#FFFFFF',
    backgroundColor: AZUL,
    wrap: true,
    alignVertical: 'center',
    align: ALINHAR_EXCEL[alinhamento(c)],
  }));
  const linhas = relatorio.linhas.map((linha) => {
    const destaque = relatorio.destaque?.linha(linha);
    return colunas.map((c) =>
      celulaExcel(c.valor(linha), c.tipo, {
        align: ALINHAR_EXCEL[alinhamento(c)],
        ...(destaque ? { backgroundColor: FUNDO_DESTAQUE } : {}),
        ...(destaque && c.destacar ? { textColor: TEXTO_DESTAQUE, fontWeight: 'bold' } : {}),
      }),
    );
  });
  if (!linhas.length) {
    linhas.push([{ value: relatorio.vazio ?? 'Nada para mostrar.', fontStyle: 'italic', textColor: CINZA }]);
  }

  await writeExcelFile([
    {
      sheet: 'Sobre o relatório',
      data: sobre,
      columns: [{ width: 22 }, { width: 58 }], // cabe numa folha A4 em pé
      showGridLines: false,
      images: logo
        ? [
            {
              content: logo.blob,
              contentType: 'image/png',
              width: LOGO.largura * LOGO.escala,
              height: LOGO.altura * LOGO.escala,
              dpi: 96 * LOGO.escala, // aparece no tamanho original (219 × 50)
              anchor: { row: 1, column: 1 },
              offsetY: 6,
              title: 'CASDventário',
            },
          ]
        : undefined,
    },
    {
      sheet: aba,
      data: [titulos, ...linhas],
      columns: colunas.map((c) => ({ width: c.largura ?? 16 })),
      stickyRowsCount: 1,
      orientation: relatorio.paisagem ? 'landscape' : undefined,
    },
  ], {
    // Com o nome da fonte em todas as células: sem ele, o LibreOffice e o
    // Google Planilhas trocam a fonte dos textos em negrito.
    fontFamily: 'Calibri',
    fontSize: 11,
  }).toFile(nomeDoArquivo(relatorio.arquivo, 'xlsx'));
}
