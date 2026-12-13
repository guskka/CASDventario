// Autenticação: login, "esqueci minha senha" e definir senha.

import { request } from "./cliente";

export function login(email, senha) {
  return request("/login", {
    method: "POST",
    body: JSON.stringify({ email, senha }),
  });
}

// "Esqueci minha senha": a API manda um link por email (resposta sempre igual,
// exista o email ou não).
export function esqueciSenha(email) {
  return request("/auth/esqueci-senha", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

// Cria a senha pelo link do email (convite ou "esqueci minha senha").
export function definirSenha(token, senha) {
  return request("/auth/definir-senha", {
    method: "POST",
    body: JSON.stringify({ token, senha }),
  });
}
