import logoUrl from '@/assets/brand/casdventario-blue-logotype.svg';

import { usuarioLogado } from './api';
import {
  alinhamento,
  AZUL,
  BORDA,
  BORDA_DESTAQUE,
  CINZA,
  dataHoraPorExtenso,
  FUNDO_CLARO,
  FUNDO_DESTAQUE,
  itensDoResumo,
  nomeDoArquivo,
  TEXTO,
  TEXTO_DESTAQUE,
  textoDosFiltros,
  valorDaColuna,
} from './relatorio-comum';

export { diaDeData, diaDeDataHora } from './relatorio-comum';

// Base dos relatórios em PDF e Excel (item 19a; também serve aos itens 18a,
// 18b, 19b e 20). Tudo é montado no navegador, e o código de cada formato
// (jsPDF, ou lib/relatorio-excel.js) só é baixado na hora de gerar o arquivo.
//
// relatorio = {
//   titulo: 'Quem está com cada notebook',
//   descricao: 'Texto curto abaixo do título.',             (opcional)
//   arquivo: 'relatorio_entrega_notebooks',  nome do arquivo, sem acento (a data entra sozinha)
//   filtros: [{ rotulo: 'Situação', valor: 'Atrasados' }],  (opcional; [] = "nenhum")
//   resumo: [                                               (opcional: os cartões)
//     { rotulo: 'Notebooks emprestados', total: true },
//     { rotulo: 'Atrasados', conta: { coluna: 'situacao', igual: 'Atrasado' },
//       percentual: true, alerta: true },
//     { rotulo: 'Itens recebidos', soma: 'recebidos' },     (soma de uma coluna)
//   ],
//   agrupamentos, quadros, graficos: [...]    só no Excel (ver lib/relatorio-excel.js)
//   aba: 'Empréstimos',                       nome da aba da lista no Excel
//   paisagem: true,                           PDF e impressão do Excel deitados
//   colunasFixas: 2,                          Excel: colunas paradas ao rolar
//   colunas: [{
//     chave: 'situacao',                      (opcional) para o resumo e os agrupamentos
//     titulo: 'Aluno',
//     valor: (linha) => texto | número | Date | null,
//     tipo: 'texto' | 'numero' | 'data',      data = dia do calendário (diaDeData...)
//     largura: 30,                            largura no Excel, em caracteres
//     pdf: 40 | 'auto' | false,               largura no PDF em mm; false = só no Excel
//     excel: false,                           só no PDF
//     alinhar: 'esquerda' | 'direita',        padrão: números à direita, o resto à esquerda
//     destacar: true,                         texto vermelho nas linhas em destaque
//   }],
//   linhas: [...],
//   destaque: { linha: (l) => true/false, legenda: 'Em vermelho: ...' },  (opcional)
//   vazio: 'Nenhum empréstimo em aberto.',    texto quando não há linhas
// }

// Tamanho do logo (viewBox do SVG) e quantas vezes ele é ampliado na imagem.
const LOGO = { largura: 219, altura: 50, escala: 4 };

function quemGerou() {
  return usuarioLogado()?.nome_completo || 'usuário não identificado';
}

// Texto de uma célula, como aparece no PDF.
function textoDaCelula(valor, tipo) {
  if (valor === null) return '';
  if (tipo === 'data') return valor.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
  return String(valor);
}

// ---------------------------------------------------------------------------
// Logo: o SVG vira PNG (o PDF não aceita SVG)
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
      return { dataUrl: tela.toDataURL('image/png') };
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
  doc.text(textoPdf(`Gerado em ${dataHoraPorExtenso(agora)}`), largura - MARGEM, y + 4.5, {
    align: 'right',
  });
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
  const itens = itensDoResumo(relatorio);
  if (itens.length) {
    const larguraCartao = 44;
    const alturaCartao = 15;
    const espaco = 4;
    y += 5;
    let x = MARGEM;
    for (const item of itens) {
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
      const valor =
        typeof item.valor === 'number' ? item.valor.toLocaleString('pt-BR') : item.valor;
      doc.text(textoPdf(valor), x + 4, y + 7.5);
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
    colunas.map((c) => textoPdf(textoDaCelula(valorDaColuna(c, linha), c.tipo))),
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
        dados.cell.styles.halign =
          alinhamento(colunas[dados.column.index]) === 'direita' ? 'right' : 'left';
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

export async function baixarExcel(relatorio) {
  const { planilhaDoRelatorio } = await import('./relatorio-excel');
  const bytes = planilhaDoRelatorio(relatorio, { autor: quemGerou() });
  baixarArquivo(
    new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    nomeDoArquivo(relatorio.arquivo, 'xlsx'),
  );
}

function baixarArquivo(blob, nome) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nome;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
