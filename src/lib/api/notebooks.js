// Notebooks.

import { formularioComFotos, request } from './cliente';

export function listarNotebooks(status) {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(`/notebooks${query}`);
}

export function buscarNotebook(id) {
  return request(`/notebooks/${id}`);
}

// Item 32: estado atual das peças (o mais recente entre cadastro, devolução e
// conserto). Responde { estado: checklist ou null }.
export function estadoAtualNotebook(id) {
  return request(`/notebooks/${id}/estado-atual`);
}

// dados inclui checklist (estado das peças ao chegar); fotos = de 1 a 8 Blobs.
export function cadastrarNotebook(dados, fotos) {
  return request('/notebooks', {
    method: 'POST',
    body: formularioComFotos(dados, fotos),
  });
}

// Adiciona fotos ao cadastro (máximo 8 no total). Num notebook antigo, sem o
// estado do cadastro, mande também o checklist. Devolve o notebook atualizado.
export function adicionarFotosNotebook(id, fotos, checklist) {
  return request(`/notebooks/${id}/fotos`, {
    method: 'PATCH',
    body: formularioComFotos(checklist ? { checklist } : {}, fotos),
  });
}

// Remove uma foto do cadastro (fica sempre pelo menos 1). Devolve o notebook.
export function removerFotoNotebook(id, idFoto) {
  return request(`/notebooks/${id}/fotos/${idFoto}`, { method: 'DELETE' });
}

export function atualizarNotebook(id, dados) {
  return request(`/notebooks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(dados),
  });
}

// "Excluir de vez" (item 16c, só Mestre), como em alunos.
export function conferirExclusaoNotebook(id) {
  return request(`/notebooks/${id}/exclusao`);
}

export function deletarNotebook(id) {
  return request(`/notebooks/${id}`, { method: 'DELETE' });
}

// Tira o notebook de uso. motivo: QUEBRADO | PERDIDO_ROUBADO | DOADO_DEVOLVIDO | OUTRO
export function inativarNotebook(id, { motivo, observacao }) {
  return request(`/notebooks/${id}/inativar`, {
    method: 'PATCH',
    body: JSON.stringify({ motivo, observacao }),
  });
}

// Notebook inativo volta a ficar Disponível.
export function reativarNotebook(id) {
  return request(`/notebooks/${id}/reativar`, { method: 'PATCH' });
}
