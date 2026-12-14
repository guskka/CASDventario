// Ajudantes do botão "Exportar" das listas (item 18a): descrevem, no cabeçalho
// do relatório, como a lista estava na tela.

// filtros = [{ rotulo: 'Curso', valor: 'EXTENSIVO', opcoes: [...], todos: 'TODOS' }]
// Só entram os filtros escolhidos (diferentes de "todos"), a busca, se houver
// texto, e se os inativos estavam aparecendo (nas telas que escondem inativos).
export function filtrosDaTela({ filtros = [], busca = '', inativos } = {}) {
  const usados = filtros
    .filter((f) => f.valor !== f.todos)
    .map((f) => ({
      rotulo: f.rotulo,
      valor: f.opcoes.find((o) => o.value === f.valor)?.label ?? String(f.valor),
    }));
  if (busca.trim()) usados.push({ rotulo: 'Busca', valor: `"${busca.trim()}"` });
  if (inativos !== undefined) {
    usados.push({ rotulo: 'Inativos', valor: inativos ? 'aparecem na lista' : 'escondidos' });
  }
  return usados;
}

// "Nome, crescente" a partir das opções de "Ordenar por" e do estado da tabela.
export function ordemDaTela(opcoes, ordenacao) {
  const atual = ordenacao?.[0];
  if (!atual) return null;
  const nome = opcoes.find((o) => o.value === atual.id)?.label ?? atual.id;
  return `${nome}, ${atual.desc ? 'decrescente' : 'crescente'}`;
}

// Texto curto abaixo do título: de qual tela veio e em que ordem.
export function descricaoDaExportacao(tela, ordem) {
  return `Lista exportada da tela ${tela}, como estava na tela${ordem ? ` (ordem: ${ordem})` : ''}.`;
}

// Situação de um aluno num material: as mesmas palavras nos relatórios de
// Entregas e de Alunos (e nas contas do Excel, que comparam o texto).
export const RECEBIDO = 'Recebido';
export const PENDENTE = 'Pendente';
