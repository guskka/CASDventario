// Usuários (administradores), com a foto de perfil e o convite.

import { request } from './cliente';

export function listarUsuarios(nome) {
  const query = nome ? `?nome=${encodeURIComponent(nome)}` : '';
  return request(`/usuarios${query}`);
}

export function buscarUsuario(id) {
  return request(`/usuarios/${id}`);
}

// dados: { nome, apelido, email, status, tipo, senha } — envie só o que mudou.
export function atualizarUsuario(id, dados) {
  return request(`/usuarios/${id}`, {
    method: 'PUT',
    body: JSON.stringify(dados),
  });
}

// "Excluir de vez" (item 16c, só Mestre), como em alunos.
export function conferirExclusaoUsuario(id) {
  return request(`/usuarios/${id}/exclusao`);
}

export function deletarUsuario(id) {
  return request(`/usuarios/${id}`, { method: 'DELETE' });
}

// Cadastra um administrador (só Mestre). A conta nasce PENDENTE e a pessoa
// recebe um email para criar a própria senha. A resposta traz
// convite: { enviado, modoDesenvolvimento, erroEmail }.
export function cadastrarUsuario({ nome, email, apelido, tipo }) {
  return request('/usuarios', {
    method: 'POST',
    body: JSON.stringify({ nome, email, apelido, tipo }),
  });
}

// Envia (ou troca) a própria foto de perfil. arquivo = File do <input type="file">.
// A API aceita JPG, PNG ou WebP até 2 MB e devolve o usuário com url_foto.
// arquivo: a foto já reduzida (Blob WebP ou JPEG, item 35). A API confere o
// tipo pelo conteúdo; o nome aqui é só informativo.
export function enviarFoto(id, arquivo) {
  const formulario = new FormData();
  formulario.append('foto', arquivo, arquivo.type === 'image/webp' ? 'foto.webp' : 'foto.jpg');
  return request(`/usuarios/${id}/foto`, { method: 'PUT', body: formulario });
}

// Remove a própria foto (volta o avatar automático).
export function removerFoto(id) {
  return request(`/usuarios/${id}/foto`, { method: 'DELETE' });
}

// Reenvia o convite de uma conta PENDENTE (o link anterior deixa de valer).
export function reenviarConvite(id) {
  return request(`/usuarios/${id}/reenviar-convite`, { method: 'POST' });
}
