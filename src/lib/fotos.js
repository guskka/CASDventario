import { useEffect, useRef, useState } from 'react';

import { API_URL } from './api';

// Fotos dos notebooks (item 25): de 1 a 8 no cadastro, no empréstimo e na
// devolução. Os mesmos limites do backend (MIN_FOTOS e MAX_FOTOS em server.js).
export const MIN_FOTOS = 1;
export const MAX_FOTOS = 8;

const LADO_MAXIMO = 1600; // px do lado maior depois de reduzir
const QUALIDADE = 0.82;

// Abre a foto escolhida (respeitando a rotação que a câmera grava nela).
async function abrirImagem(arquivo) {
  try {
    return await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`Não foi possível abrir "${arquivo.name}". Use uma foto JPG, PNG ou WebP.`);
  }
}

// Desenha a imagem com o lado maior em até ladoMaximo px e gera um Blob WebP
// (ou JPEG, nos navegadores que não geram WebP).
async function codificar(imagem, ladoMaximo, qualidade, nome) {
  const escala = Math.min(1, ladoMaximo / Math.max(imagem.width, imagem.height));
  const tela = document.createElement('canvas');
  tela.width = Math.max(1, Math.round(imagem.width * escala));
  tela.height = Math.max(1, Math.round(imagem.height * escala));
  tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);

  const gerar = (tipo) => new Promise((pronto) => tela.toBlob(pronto, tipo, qualidade));
  let blob = await gerar('image/webp');
  if (!blob || blob.type !== 'image/webp') {
    blob = await gerar('image/jpeg');
  }
  if (!blob) {
    throw new Error(`Não foi possível preparar "${nome}" para envio.`);
  }
  return blob;
}

// Reduz a foto no próprio navegador antes de enviar: uma foto de celular de
// 5 MB vira uns 300 KB (mais rápido em internet fraca e ocupa menos espaço).
// Devolve um Blob WebP (ou JPEG, nos navegadores que não geram WebP).
export async function reduzirFoto(arquivo) {
  const imagem = await abrirImagem(arquivo);
  try {
    return await codificar(imagem, LADO_MAXIMO, QUALIDADE, arquivo.name);
  } finally {
    imagem.close?.();
  }
}

// Foto de perfil (item 35): o mesmo processo, num tamanho de avatar. Se o
// arquivo ainda passar do limite da API (2 MB), tenta de novo menor e com
// menos qualidade, até caber.
export const LIMITE_FOTO_PERFIL = 2 * 1024 * 1024;
const TENTATIVAS_PERFIL = [
  [1024, 0.85],
  [1024, 0.7],
  [768, 0.7],
  [512, 0.65],
  [384, 0.6],
  [256, 0.5],
];
export async function reduzirFotoPerfil(arquivo, limite = LIMITE_FOTO_PERFIL) {
  const imagem = await abrirImagem(arquivo);
  try {
    for (const [lado, qualidade] of TENTATIVAS_PERFIL) {
      const blob = await codificar(imagem, lado, qualidade, arquivo.name);
      if (blob.size < limite) return blob;
    }
  } finally {
    imagem.close?.();
  }
  throw new Error('Não foi possível deixar a foto com menos de 2 MB. Tente outra foto.');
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
    const novas = blobs.map((blob) => ({
      chave: `nova-${(proximaChave += 1)}`,
      blob,
      src: URL.createObjectURL(blob),
    }));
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
