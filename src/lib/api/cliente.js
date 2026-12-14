// Base de todas as chamadas: o endereço da API, request() e o formulário
// multipart com fotos.

import { encerrarSessao, usuarioLogado } from './sessao';

// URL base da API. Padrão: o backend local (porta 3333). Para apontar para outro
// endereço (outro computador, servidor de produção, backend de teste), crie um
// arquivo .env na pasta do frontend com: VITE_API_URL=http://endereco:porta
export const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:3333';

// Formulário multipart: "dados" (JSON) + as fotos no campo "fotos" (item 25).
export function formularioComFotos(dados, fotos) {
  const formulario = new FormData();
  formulario.append('dados', JSON.stringify(dados));
  fotos.forEach((blob, i) => {
    const extensao = blob.type === 'image/webp' ? 'webp' : 'jpg';
    formulario.append('fotos', blob, `foto-${i + 1}.${extensao}`);
  });
  return formulario;
}

// Função genérica que todas as chamadas usam por baixo dos panos.
// Ela já lida com JSON e com erros vindos da API.
export async function request(caminho, opcoes = {}) {
  const headers = { ...opcoes.headers };

  // Só avisa que está mandando JSON quando realmente há um corpo
  // (a API recusa DELETE/GET com "Content-Type: application/json" e corpo vazio).
  // Arquivos (FormData) não: o navegador monta o cabeçalho certo sozinho.
  if (opcoes.body !== undefined && !(opcoes.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }

  // Envia o token recebido no login: sem ele, a API recusa a requisição.
  const token = usuarioLogado()?.token;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const resposta = await fetch(`${API_URL}${caminho}`, { ...opcoes, headers });

  // Respostas 204 (delete, por exemplo) não têm corpo — não dá pra chamar .json() nelas.
  const dados = resposta.status !== 204 ? await resposta.json() : null;

  // Token vencido ou conta desativada: encerra a sessão e volta ao login.
  // (No próprio /login, 401 significa só "email ou senha inválidos".)
  if (resposta.status === 401 && caminho !== '/login') {
    encerrarSessao();
    window.location.assign('/signin');
  }

  if (!resposta.ok) {
    // Lança um erro com a mensagem que a API mandou (ex: "Email ou senha inválidos.")
    // pra quem chamou a função conseguir mostrar isso na tela.
    throw new Error(dados?.erro ?? 'Erro inesperado na API.');
  }

  return dados;
}
