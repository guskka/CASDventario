import { request } from "./cliente";

// Histórico de alterações (aba Logs, só Mestre). Itens 22a e 22b: a API
// filtra e divide em páginas. filtros: { area, tipo, busca, pagina, porPagina,
// ordem, direcao } (tudo opcional). Responde { logs, total, pagina, porPagina }.
export function listarLogs(filtros = {}) {
  const parametros = new URLSearchParams();
  for (const [chave, valor] of Object.entries(filtros)) {
    if (valor !== undefined && valor !== null && valor !== "") {
      parametros.set(chave, String(valor));
    }
  }
  const query = parametros.toString();
  return request(`/logs${query ? `?${query}` : ""}`);
}
