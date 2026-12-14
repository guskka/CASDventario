import { useState } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';
import { ProhibitIcon } from '@phosphor-icons/react/dist/csr/Prohibit';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { toast } from '@/components/ui/toast';
import { atualizarMaterial } from '@/lib/api';
import { avisar, MATERIAIS_ALTERADOS } from '@/lib/eventos';
import { rotuloOrigem } from '@/lib/remessas-textos';

// Item C: um botão só para a situação do tipo de material, como nas outras
// listas: Inativar se ativo, Reativar se inativo.
// Inativo = não entra em remessa nova. O estoque que já existe continua no
// Estoque e nas Entregas, e as remessas antigas não mudam.
export default function SituacaoTipoDialog({ material }) {
  const [aberta, setAberta] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  const inativar = material.ativo;
  const nome = `“${material.nome}”`;

  function abrirOuFechar(abrir) {
    if (abrir) setErro('');
    setAberta(abrir);
  }

  async function confirmar() {
    setErro('');
    setSalvando(true);
    try {
      await atualizarMaterial(material.id_material, { ativo: !inativar });
      toast.add({
        type: 'success',
        description: inativar
          ? `${nome} foi inativado. Para ver os inativos, use “Mostrar inativos”.`
          : `${nome} foi reativado.`,
      });
      avisar(MATERIAIS_ALTERADOS);
      setAberta(false);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberta} onOpenChange={abrirOuFechar}>
      {/* O mesmo botão abre a dica (ao passar o mouse) e a janela (ao clicar). */}
      <Tooltip>
        <TooltipTrigger
          render={
            <DialogTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`${inativar ? 'Inativar' : 'Reativar'} ${material.nome}`}
                />
              }
            />
          }
        >
          {inativar ? <ProhibitIcon /> : <ArrowCounterClockwiseIcon />}
        </TooltipTrigger>
        <TooltipContent>{inativar ? 'Inativar' : 'Reativar'}</TooltipContent>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {inativar ? 'Inativar tipo de material?' : 'Reativar tipo de material?'}
          </DialogTitle>
          <DialogDescription>
            {inativar
              ? `${nome} deixa de aparecer na hora de registrar uma remessa nova.`
              : `${nome} volta a aparecer nas remessas novas da origem ${rotuloOrigem(material.origem)}.`}
          </DialogDescription>
        </DialogHeader>
        {inativar && (
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>O estoque que já existe continua no Estoque e pode ser entregue normalmente.</li>
            <li>As remessas antigas não mudam.</li>
            <li>Para reativar, ligue “Mostrar inativos” e use o botão Reativar.</li>
          </ul>
        )}
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <DialogFooter>
          <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          <Button onClick={confirmar} disabled={salvando}>
            {salvando
              ? inativar
                ? 'Inativando...'
                : 'Reativando...'
              : inativar
                ? 'Sim, inativar'
                : 'Sim, reativar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
