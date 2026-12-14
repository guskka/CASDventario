import { descricaoDaExportacao } from '@/lib/exportar';
import { diaDeDataHora } from '@/lib/relatorio';
import { descreverVideo, MOTIVOS_INATIVACAO, rotuloMotivo } from './notebooks-textos';

// Item 18a: a lista de notebooks como está na tela, em PDF e Excel.
// Item 18b: os inativos escondidos entram no resumo, e os motivos da
// inativação ganham uma tabela (quando os inativos estão na lista).

// Nomes curtos dos status, para a tabela e o resumo.
const STATUS = {
  DISPONIVEL: 'Disponível',
  INDISPONIVEL: 'Emprestado',
  MANUTENCAO: 'Em manutenção',
  INATIVO: 'Inativo',
};

// inativosEscondidos: inativos que passariam pelos filtros, mas estão escondidos
export function relatorioListaNotebooks(
  notebooks,
  { filtros, ordem, mostrarInativos, inativosEscondidos = 0 },
) {
  const contaStatus = (valor) => ({ coluna: 'status', igual: STATUS[valor] });
  return {
    titulo: 'Lista de notebooks',
    descricao: descricaoDaExportacao('Notebooks', ordem),
    arquivo: 'lista_notebooks',
    filtros,
    aba: 'Notebooks',
    paisagem: true,
    colunasFixas: 2, // Nº e Modelo
    resumo: [
      { rotulo: 'Notebooks na lista', total: true },
      { rotulo: 'Disponíveis', conta: contaStatus('DISPONIVEL'), percentual: true },
      { rotulo: 'Emprestados', conta: contaStatus('INDISPONIVEL'), percentual: true },
      { rotulo: 'Em manutenção', conta: contaStatus('MANUTENCAO'), percentual: true },
      // escondidos, os inativos não estão na lista: o número vem pronto
      mostrarInativos
        ? { rotulo: 'Inativos', conta: contaStatus('INATIVO'), percentual: true }
        : { rotulo: 'Inativos fora da lista', valor: inativosEscondidos },
    ],
    agrupamentos: [
      {
        titulo: 'Notebooks por status',
        coluna: 'status',
        categorias: Object.entries(STATUS)
          .filter(([valor]) => mostrarInativos || valor !== 'INATIVO')
          .map(([, texto]) => texto),
        rotuloQuantidade: 'Notebooks',
      },
      // só os inativos têm motivo; os outros ficam de fora da tabela
      ...(mostrarInativos
        ? [
            {
              titulo: 'Inativos por motivo',
              coluna: 'motivo',
              categorias: MOTIVOS_INATIVACAO.map((m) => m.label),
              mostrarVazias: false,
              ignorarVazias: true,
              percentualDoTotal: false,
              rotuloQuantidade: 'Notebooks',
            },
          ]
        : []),
    ],
    vazio: 'Nenhum notebook com esses filtros.',
    linhas: notebooks,
    colunas: [
      {
        titulo: 'Nº',
        valor: (nb) => nb.id_notebook,
        tipo: 'numero',
        alinhar: 'esquerda',
        largura: 7,
        pdf: 11,
      },
      { titulo: 'Modelo', valor: (nb) => nb.modelo, largura: 30 },
      { titulo: 'Processador', valor: (nb) => nb.processador, largura: 28 },
      {
        titulo: 'RAM (GB)',
        valor: (nb) => nb.memoria_ram_gb,
        tipo: 'numero',
        largura: 10,
        pdf: 18,
      },
      {
        titulo: 'Armazenamento (GB)',
        valor: (nb) => nb.armazenamento_gb,
        tipo: 'numero',
        largura: 14,
        pdf: 34, // o título cabe numa linha só
      },
      { titulo: 'Vídeo', valor: descreverVideo, largura: 30 },
      { titulo: 'Sistema', valor: (nb) => nb.sistema_operacional, largura: 20, pdf: 30 },
      {
        chave: 'status',
        titulo: 'Status',
        valor: (nb) => STATUS[nb.status] ?? nb.status,
        largura: 15,
        pdf: 26,
      },
      {
        chave: 'motivo',
        titulo: 'Motivo da inativação',
        valor: (nb) => (nb.motivo_inativacao ? rotuloMotivo(nb.motivo_inativacao) : null),
        largura: 22,
        pdf: false,
      },
      {
        titulo: 'Observação da inativação',
        valor: (nb) => nb.observacao_inativacao,
        largura: 30,
        pdf: false,
      },
      {
        titulo: 'Fotos do cadastro',
        valor: (nb) => nb.qtd_fotos,
        tipo: 'numero',
        largura: 10,
        pdf: false,
      },
      {
        titulo: 'Cadastrado em',
        valor: (nb) => diaDeDataHora(nb.criado_em),
        tipo: 'data',
        largura: 15,
        pdf: false,
      },
    ],
  };
}
