// Alunos, com a importação por planilha.

import { request } from "./cliente";

export function listarAlunos(nome) {
  const query = nome ? `?nome=${encodeURIComponent(nome)}` : "";
  return request(`/alunos${query}`);
}

export function buscarAluno(rm) {
  return request(`/alunos/${rm}`);
}

// turma pode ser null (aluno sem turma); status padrão ATIVO.
export function cadastrarAluno({ rm, nome, email, turma, curso, status }) {
  return request("/alunos", {
    method: "POST",
    body: JSON.stringify({ rm, nome, email, turma, curso, status }),
  });
}

export function atualizarAluno(rm, dados) {
  return request(`/alunos/${rm}`, {
    method: "PUT",
    body: JSON.stringify(dados),
  });
}

// "Excluir de vez" (item 16c, só Mestre). A conferência responde
// { podeExcluir, impedimentos: [frases] }; o DELETE confere tudo de novo.
export function conferirExclusaoAluno(rm) {
  return request(`/alunos/${rm}/exclusao`);
}

export function deletarAluno(rm) {
  return request(`/alunos/${rm}`, { method: "DELETE" });
}

// Importação por planilha. linhas = [{ linha, rm, nome, email, curso, turma }].
// A prévia só confere; importar cadastra os novos sem problema e atualiza os já
// cadastrados cujos RMs estão em "atualizar".
export function previaImportacaoAlunos(linhas) {
  return request("/alunos/importar/previa", {
    method: "POST",
    body: JSON.stringify({ linhas }),
  });
}

export function importarAlunos(linhas, atualizar = []) {
  return request("/alunos/importar", {
    method: "POST",
    body: JSON.stringify({ linhas, atualizar }),
  });
}

// Empréstimos de um aluno (todos; os em aberto têm situacao diferente de DEVOLVIDO).
export function emprestimosDoAluno(rm) {
  return request(`/emprestimos?alunoRm=${encodeURIComponent(rm)}`);
}
