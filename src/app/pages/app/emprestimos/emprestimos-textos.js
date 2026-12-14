// Opções e textos de Empréstimos de notebook (valores do banco:
// tb_emprestimo_notebook). As partes do checklist ficam em lib/checklist.js,
// e as datas e os prazos, em lib/datas.js.

export const SITUACOES = [
  { label: 'Em andamento', value: 'EM_ANDAMENTO', variant: 'default' },
  { label: 'Atrasado', value: 'ATRASADO', variant: 'destructive' },
  { label: 'Devolvido', value: 'DEVOLVIDO', variant: 'outline' },
];

export function situacao(valor) {
  return SITUACOES.find((s) => s.value === valor) ?? { label: valor, variant: 'outline' };
}

export const PRAZO_PADRAO_DIAS = 30;
