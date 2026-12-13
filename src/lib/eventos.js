// Avisos simples entre partes da tela que não estão ligadas diretamente.
// Ex.: depois de salvar um administrador (numa janela), a lista recarrega sozinha.

export const USUARIOS_ALTERADOS = 'usuarios-alterados';
export const ALUNOS_ALTERADOS = 'alunos-alterados';
export const NOTEBOOKS_ALTERADOS = 'notebooks-alterados';
export const REMESSAS_ALTERADAS = 'remessas-alteradas';
export const MATERIAIS_ALTERADOS = 'materiais-alterados';
export const ENTREGAS_ALTERADAS = 'entregas-alteradas';
export const EMPRESTIMOS_ALTERADOS = 'emprestimos-alterados';

export function avisar(evento) {
  window.dispatchEvent(new Event(evento));
}
