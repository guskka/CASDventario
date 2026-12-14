// Opções e textos de Remessas e Estoque (valores do banco: tb_remessa, tb_estoque).
// As datas ficam em lib/datas.js.

export const ORIGENS = [
  { label: 'Poliedro', value: 'POLIEDRO' },
  { label: 'CASD', value: 'CASD' },
];

// Só alguns materiais têm volume (ex: Kit Poliedro). "Sem volume" vira null ao salvar.
export const SEM_VOLUME = 'SEM_VOLUME';
export const VOLUMES = [
  { label: 'Sem volume', value: SEM_VOLUME },
  { label: 'Vol. 1', value: 'VOL1' },
  { label: 'Vol. 2', value: 'VOL2' },
  { label: 'Vol. 3', value: 'VOL3' },
  { label: 'Vol. 4', value: 'VOL4' },
];

export function rotuloOrigem(valor) {
  return ORIGENS.find((o) => o.value === valor)?.label ?? valor;
}

export function rotuloVolume(valor) {
  return valor ? (VOLUMES.find((v) => v.value === valor)?.label ?? valor) : '—';
}
