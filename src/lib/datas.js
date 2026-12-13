// Datas: formatação para a tela, valores dos campos de data e prazos.

// Datas sem hora (data de recebimento) chegam como meia-noite em UTC: formatar
// em UTC evita mostrar o dia anterior no fuso de Brasília.
export function formatarDataSemHora(valor) {
  return valor ? new Date(valor).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—';
}

// "2026-03-10T00:00:00.000Z" -> "2026-03-10" (formato do campo de data do formulário)
export function paraCampoData(valor) {
  return valor ? String(valor).slice(0, 10) : '';
}

export function hojeCampoData() {
  return new Date().toLocaleDateString('sv-SE'); // "AAAA-MM-DD" no fuso local
}

// Data de hoje + N dias, no formato do campo de data ("AAAA-MM-DD").
export function hojeMaisDias(dias) {
  const data = new Date();
  data.setDate(data.getDate() + dias);
  return data.toLocaleDateString('sv-SE');
}

// Dias de hoje até a data de devolução (negativo = atrasado).
// previsao chega como "AAAA-MM-DDT00:00:00.000Z" (data sem hora, em UTC).
export function diasParaDevolver(previsao) {
  const hoje = Date.parse(hojeMaisDias(0));
  return Math.round((Date.parse(String(previsao).slice(0, 10)) - hoje) / 86400000);
}

// "atrasado há 5 dias", "vence hoje", "vence em 3 dias"
export function textoPrazo(dias) {
  if (dias < 0) {
    return `atrasado há ${-dias} dia${dias === -1 ? '' : 's'}`;
  }
  if (dias === 0) {
    return 'vence hoje';
  }
  return `vence em ${dias} dia${dias === 1 ? '' : 's'}`;
}
