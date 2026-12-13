// Dashboard (página inicial).

import { request } from './cliente';

// Resumo: estoque, notebooks, empréstimos atrasados e vencendo, alunos ativos
// e as últimas entregas.
export function resumoDashboard() {
  return request('/dashboard');
}
