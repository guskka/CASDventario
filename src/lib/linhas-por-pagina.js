// "Linhas por página" das listas (DataTable): as opções e a escolha de cada
// lista, guardada neste navegador. Se o navegador bloquear o armazenamento
// (ex.: janela anônima), a lista continua funcionando, só não lembra a escolha.

export const OPCOES_LINHAS = [10, 20, 50, 100].map((n) => ({ label: String(n), value: n }));
const PREFIXO_LINHAS = 'casd-linhas-por-pagina:';

export function lerLinhasSalvas(chave) {
  if (!chave) return null;
  try {
    const n = Number(localStorage.getItem(PREFIXO_LINHAS + chave));
    return OPCOES_LINHAS.some((opcao) => opcao.value === n) ? n : null;
  } catch {
    return null;
  }
}

export function salvarLinhas(chave, n) {
  if (!chave) return;
  try {
    localStorage.setItem(PREFIXO_LINHAS + chave, String(n));
  } catch {
    // sem armazenamento: só não lembra a escolha
  }
}
