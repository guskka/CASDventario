// Tipos de material, remessas e estoque.

import { request } from "./cliente";

// Tipos de material ativos (Kit Poliedro, Português...), em ordem alfabética.
export function listarMateriais() {
  return request("/materiais");
}

// origem: POLIEDRO ou CASD (item 34). O tipo só aparece nas remessas dessa origem.
export function cadastrarMaterial(nome, origem) {
  return request("/materiais", {
    method: "POST",
    body: JSON.stringify({ nome, origem }),
  });
}

// Remessas com os materiais (itens) e os totais, mais recentes primeiro.
export function listarRemessas() {
  return request("/remessas");
}

// dados: { dataRecebimento: "AAAA-MM-DD", origem, descricao,
//          itens: [{ id?, materialId, volume, anoLetivo, quantidade }] }
// Na edição, "itens" é a lista completa (veja as regras no backend).
export function cadastrarRemessa(dados) {
  return request("/remessas", {
    method: "POST",
    body: JSON.stringify(dados),
  });
}

export function atualizarRemessa(id, dados) {
  return request(`/remessas/${id}`, {
    method: "PUT",
    body: JSON.stringify(dados),
  });
}

export function deletarRemessa(id) {
  return request(`/remessas/${id}`, { method: "DELETE" });
}

// Tela Estoque: um total por material (tipo + volume + ano), somando as remessas.
export function resumoEstoque() {
  return request("/estoques/resumo");
}
