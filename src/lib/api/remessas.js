// Tipos de material, remessas e estoque.

import { request } from './cliente';

// Tipos de material ativos (Kit Poliedro, Português...), em ordem alfabética.
// todos = true traz também os inativos (aba "Tipos de material" do Estoque).
// Cada um vem com qtd_remessas (em quantas remessas aparece).
export function listarMateriais(todos = false) {
  return request(todos ? '/materiais?todos=1' : '/materiais');
}

// origem: POLIEDRO ou CASD (item 34). O tipo só aparece nas remessas dessa origem.
export function cadastrarMaterial(nome, origem) {
  return request('/materiais', {
    method: 'POST',
    body: JSON.stringify({ nome, origem }),
  });
}

// Item C: dados = { nome?, origem?, ativo? } (só o que muda). A origem só muda
// se o tipo nunca entrou em remessa.
export function atualizarMaterial(id, dados) {
  return request(`/materiais/${id}`, {
    method: 'PUT',
    body: JSON.stringify(dados),
  });
}

// "Excluir de vez" (só Mestre): { podeExcluir, impedimentos }.
export function conferirExclusaoMaterial(id) {
  return request(`/materiais/${id}/exclusao`);
}

export function deletarMaterial(id) {
  return request(`/materiais/${id}`, { method: 'DELETE' });
}

// Remessas com os materiais (itens) e os totais, mais recentes primeiro.
export function listarRemessas() {
  return request('/remessas');
}

// dados: { dataRecebimento: "AAAA-MM-DD", origem, descricao,
//          itens: [{ id?, materialId, volume, anoLetivo, quantidade }] }
// Na edição, "itens" é a lista completa (veja as regras no backend).
export function cadastrarRemessa(dados) {
  return request('/remessas', {
    method: 'POST',
    body: JSON.stringify(dados),
  });
}

export function atualizarRemessa(id, dados) {
  return request(`/remessas/${id}`, {
    method: 'PUT',
    body: JSON.stringify(dados),
  });
}

export function deletarRemessa(id) {
  return request(`/remessas/${id}`, { method: 'DELETE' });
}

// Tela Estoque: um total por material (tipo + volume + ano), somando as remessas.
export function resumoEstoque() {
  return request('/estoques/resumo');
}
