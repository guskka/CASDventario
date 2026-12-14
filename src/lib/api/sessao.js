// Sessão (item 36): uma conta por navegador. O login fica no localStorage, então
// todas as abas usam a mesma conta, e ele continua depois de fechar a aba, até
// o token de 8h vencer ou alguém clicar em "Sair". Quando ele muda numa aba,
// as outras ficam sabendo pelo evento "storage" (SincronizarSessao, em
// app/routes/sincronizar-sessao.jsx).
export const CHAVE_SESSAO = 'usuario';

// Texto guardado da sessão -> objeto (null se vazio ou corrompido).
export function lerSessao(texto) {
  try {
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null;
  }
}

// Lê o usuário salvo no login. Retorna null se não houver ninguém logado
// (ou se o dado salvo estiver corrompido).
export function usuarioLogado() {
  try {
    return lerSessao(localStorage.getItem(CHAVE_SESSAO));
  } catch {
    return null;
  }
}

// Guarda o login (resposta do /login: dados do usuário + token), para todas as abas.
export function salvarSessao(usuario) {
  localStorage.setItem(CHAVE_SESSAO, JSON.stringify(usuario));
}

// true se existe um login com token ainda dentro da validade (8h).
// Lê a data de expiração que vem dentro do próprio token (campo "exp").
export function sessaoValida() {
  const token = usuarioLogado()?.token;
  if (typeof token !== 'string') {
    return false;
  }

  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { exp } = JSON.parse(atob(base64));
    return typeof exp === 'number' && exp * 1000 > Date.now();
  } catch {
    return false;
  }
}

// true se quem está logado é Administrador Mestre.
export function usuarioEhMestre() {
  return usuarioLogado()?.tipo === 'MESTRE';
}

// Atualiza os dados guardados da sessão (ex: depois de editar o próprio nome),
// mantendo o token.
export function atualizarSessao(dados) {
  const atual = usuarioLogado();
  if (atual) {
    salvarSessao({ ...atual, ...dados });
  }
}

// Encerra a sessão (botão "Sair", token vencido ou conta desativada): vale
// para todas as abas deste navegador.
export function encerrarSessao() {
  try {
    localStorage.removeItem(CHAVE_SESSAO);
  } catch {
    // armazenamento bloqueado: não havia sessão guardada
  }
}
