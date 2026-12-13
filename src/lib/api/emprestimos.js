// Empréstimos de notebook e devoluções.

import { formularioComFotos, request } from "./cliente";

// Mais recentes primeiro. situacao (opcional): EM_ANDAMENTO, ATRASADO ou DEVOLVIDO.
export function listarEmprestimos(situacao) {
  const query = situacao ? `?situacao=${encodeURIComponent(situacao)}` : "";
  return request(`/emprestimos${query}`);
}

// dados: { notebookId, alunoRm, previsaoDevolucao: "AAAA-MM-DD", checklist: {...} }
// O notebook passa a "emprestado" sozinho; a API recusa se não estiver disponível.
// fotos = Blobs (de 1 a 8) do notebook na saída, já reduzidos (lib/fotos.js).
// dados = { notebookId, alunoRm, previsaoDevolucao, observacoes? }. O estado
// das peças não vai: a API copia o estado atual do notebook (item 32).
export function registrarEmprestimo(dados, fotos) {
  return request("/emprestimos", {
    method: "POST",
    body: formularioComFotos(dados, fotos),
  });
}

// Só a previsão de devolução pode mudar (mais prazo).
export function alterarPrevisaoEmprestimo(id, previsaoDevolucao) {
  return request(`/emprestimos/${id}`, {
    method: "PUT",
    body: JSON.stringify({ previsaoDevolucao }),
  });
}

// Desfaz um empréstimo registrado por engano (o notebook volta a ficar disponível).
export function desfazerEmprestimo(id) {
  return request(`/emprestimos/${id}`, { method: "DELETE" });
}

// dados: { emprestimoId, checklist: {...}, dataDevolucao?, enviarParaManutencao? }
// O notebook volta a ficar disponível, ou vai para manutenção se voltou com dano.
// fotos = Blobs (de 1 a 8) do notebook na volta, já reduzidos (lib/fotos.js).
export function registrarDevolucao(dados, fotos) {
  return request("/devolucoes", {
    method: "POST",
    body: formularioComFotos(dados, fotos),
  });
}

// Desfaz uma devolução registrada por engano (o empréstimo volta a ficar em aberto).
export function desfazerDevolucao(id) {
  return request(`/devolucoes/${id}`, { method: "DELETE" });
}
