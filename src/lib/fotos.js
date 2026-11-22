import { useEffect, useRef, useState } from 'react';

import { API_URL } from './api';

// Fotos dos notebooks (item 25): de 1 a 8 no cadastro, no empréstimo e na
// devolução. Os mesmos limites do backend (MIN_FOTOS e MAX_FOTOS em server.js).
export const MIN_FOTOS = 1;
export const MAX_FOTOS = 8;

const LADO_MAXIMO = 1600; // px do lado maior depois de reduzir
const QUALIDADE = 0.82;

// Reduz a foto no próprio navegador antes de enviar: uma foto de celular de
// 5 MB vira uns 300 KB (mais rápido em internet fraca e ocupa menos espaço).
// Devolve um Blob WebP (ou JPEG, nos navegadores que não geram WebP).
export async function reduzirFoto(arquivo) {
  let imagem;
  try {
    // from-image: respeita a rotação que a câmera grava na foto
    imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`Não foi possível abrir "${arquivo.name}". Use uma foto JPG, PNG ou WebP.`);
  }
  const escala = Math.min(1, LADO_MAXIMO / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close?.();

  const gerar = (tipo) => new Promise((pronto) => tela.toBlob(pronto, tipo, QUALIDADE));
  let blob = await gerar('image/webp');
  if (!blob || blob.type !== 'image/webp') {
    blob = await gerar('image/jpeg');
  }
  if (!blob) {
    throw new Error(`Não foi possível preparar "${arquivo.name}" para envio.`);
  }
  return blob;
}

// Endereço completo de uma foto que veio da API ("/uploads/notebooks/...").
export function urlFoto(caminho) {
  return `${API_URL}${caminho}`;
}

let proximaChave = 0;

// Fotos escolhidas na tela e ainda não enviadas: [{ chave, blob, src }].
// src é um endereço temporário do navegador, liberado ao remover ou sair.
export function useFotosNovas() {
  const [fotos, setFotos] = useState([]);
  const atuais = useRef([]);

  useEffect(() => {
    atuais.current = fotos;
  }, [fotos]);
  useEffect(() => () => atuais.current.forEach((f) => URL.revokeObjectURL(f.src)), []);

  function adicionar(blobs) {
    const novas = blobs.map((blob) => ({ chave: `nova-${(proximaChave += 1)}`, blob, src: URL.createObjectURL(blob) }));
    setFotos((lista) => [...lista, ...novas]);
  }

  function remover(chave) {
    const foto = atuais.current.find((f) => f.chave === chave);
    if (foto) URL.revokeObjectURL(foto.src);
    setFotos((lista) => lista.filter((f) => f.chave !== chave));
  }

  function limpar() {
    atuais.current.forEach((f) => URL.revokeObjectURL(f.src));
    setFotos([]);
  }

  return { fotos, adicionar, remover, limpar };
}
