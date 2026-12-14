import { useRef, useState } from 'react';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight';
import { ImageIcon } from '@phosphor-icons/react/dist/csr/Image';
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash';
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple';

import { Button } from '@/components/ui/button';
import { MAX_FOTOS, reduzirFoto } from '@/lib/fotos';

// Painel de fotos do protótipo (prototipo/notebook-registro.png): foto grande,
// setas e números para trocar de foto, e o botão "Enviar imagem".
//   fotos = [{ chave, src }]
//   onEscolher(blobs): fotos escolhidas, já reduzidas (sem: só mostra)
//   onRemover(chave): remove a foto mostrada (sem: não dá para remover)
//   podeRemover: false desliga a lixeira (ex.: a última foto do cadastro)
//   confirmarRemocao: pede "Remover esta foto?" antes (fotos já salvas)
//   ocupado: enviando para a API (desliga os botões)
export default function PainelFotos({
  titulo = 'Fotos',
  obrigatorio = false,
  dica,
  fotos,
  onEscolher,
  onRemover,
  podeRemover = true,
  confirmarRemocao = false,
  ocupado = false,
  maximo = MAX_FOTOS,
}) {
  const entrada = useRef(null);
  const [indice, setIndice] = useState(0);
  const [preparando, setPreparando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState('');

  const atual = Math.min(indice, Math.max(fotos.length - 1, 0));
  const foto = fotos[atual];
  const cabem = maximo - fotos.length;
  const travado = ocupado || preparando;

  async function escolher(evento) {
    const arquivos = [...(evento.target.files ?? [])];
    evento.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivos.length) return;
    setErro('');
    if (arquivos.length > cabem) {
      setErro(`Só cabem mais ${cabem} foto${cabem === 1 ? '' : 's'} (máximo ${maximo}).`);
      arquivos.splice(cabem);
    }
    if (!arquivos.length) return;
    setPreparando(true);
    try {
      const blobs = [];
      for (const arquivo of arquivos) blobs.push(await reduzirFoto(arquivo));
      await onEscolher(blobs);
      setIndice(fotos.length); // mostra a primeira das novas
    } catch (err) {
      setErro(err.message);
    } finally {
      setPreparando(false);
    }
  }

  async function remover() {
    if (confirmarRemocao && !confirmando) {
      setConfirmando(true);
      return;
    }
    setConfirmando(false);
    setErro('');
    try {
      await onRemover(foto.chave);
    } catch (err) {
      setErro(err.message);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">
          {titulo}
          {obrigatorio && <span className="text-destructive">*</span>}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {fotos.length} de {maximo}
        </span>
      </div>

      <div className="relative aspect-[4/3] overflow-hidden rounded-lg border bg-muted/40">
        {foto ? (
          <a href={foto.src} target="_blank" rel="noreferrer" title="Abrir a foto em tamanho real">
            <img
              src={foto.src}
              alt={`Foto ${atual + 1} de ${fotos.length}`}
              className="size-full object-contain"
            />
          </a>
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageIcon className="size-16" aria-hidden="true" />
            <span className="text-sm">Nenhuma foto ainda</span>
          </div>
        )}

        {foto && onRemover && (
          <div className="absolute top-2 right-2 flex items-center gap-1 rounded-md bg-background/90 p-1 shadow-sm">
            {confirmando ? (
              <>
                <span className="px-1 text-xs">Remover esta foto?</span>
                <Button
                  type="button"
                  size="xs"
                  variant="destructive"
                  onClick={remover}
                  disabled={travado}
                >
                  Sim
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={() => setConfirmando(false)}
                >
                  Não
                </Button>
              </>
            ) : (
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={remover}
                disabled={travado || !podeRemover}
                aria-label={`Remover a foto ${atual + 1}`}
                title={podeRemover ? 'Remover esta foto' : 'Precisa ficar pelo menos 1 foto'}
              >
                <TrashIcon />
              </Button>
            )}
          </div>
        )}
      </div>

      {fotos.length > 1 && (
        <nav
          className="flex flex-wrap items-center justify-center gap-1"
          aria-label="Trocar de foto"
        >
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => setIndice(atual - 1)}
            disabled={atual === 0}
            aria-label="Foto anterior"
          >
            <CaretLeftIcon />
          </Button>
          {fotos.map((f, i) => (
            <Button
              key={f.chave}
              type="button"
              size="icon-sm"
              variant={i === atual ? 'default' : 'ghost'}
              onClick={() => {
                setIndice(i);
                setConfirmando(false);
              }}
              aria-label={`Foto ${i + 1}`}
              aria-current={i === atual ? 'true' : undefined}
            >
              {i + 1}
            </Button>
          ))}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            onClick={() => setIndice(atual + 1)}
            disabled={atual === fotos.length - 1}
            aria-label="Próxima foto"
          >
            <CaretRightIcon />
          </Button>
        </nav>
      )}

      {onEscolher && (
        <>
          {/* image/*: no celular, dá para tirar a foto na hora ou escolher da galeria */}
          <input
            ref={entrada}
            type="file"
            accept="image/*"
            multiple
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={escolher}
          />
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => entrada.current?.click()}
            disabled={travado || cabem <= 0}
          >
            <UploadSimpleIcon />
            {preparando ? 'Preparando...' : ocupado ? 'Enviando...' : 'Enviar imagem'}
          </Button>
        </>
      )}

      {dica && !erro && <p className="text-xs text-muted-foreground">{dica}</p>}
      {erro && (
        <p role="alert" className="text-sm text-destructive">
          {erro}
        </p>
      )}
    </div>
  );
}
