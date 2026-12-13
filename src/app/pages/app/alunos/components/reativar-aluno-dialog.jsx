import { useState } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise';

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
import { atualizarAluno } from '@/lib/api';
import { avisar, ALUNOS_ALTERADOS } from '@/lib/eventos';

// "Reativar" (item 30): aparece no lugar do "Inativar" quando o aluno está
// inativo. O aluno volta para a lista e pode receber kits e notebooks de novo.
// Mesmo modelo do reativar notebook.
export default function ReativarAlunoDialog({ aluno }) {
  const [aberta, setAberta] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function abrirOuFechar(abrir) {
    if (abrir) setErro('');
    setAberta(abrir);
  }

  async function reativar() {
    setErro('');
    setSalvando(true);
    try {
      await atualizarAluno(aluno.rm_aluno, { status: 'ATIVO' });
      toast.add({ type: 'success', description: `${aluno.nome_completo} foi reativado.` });
      avisar(ALUNOS_ALTERADOS);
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
                  aria-label={`Reativar ${aluno.nome_completo}`}
                />
              }
            />
          }
        >
          <ArrowCounterClockwiseIcon />
        </TooltipTrigger>
        <TooltipContent>Reativar</TooltipContent>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reativar aluno?</DialogTitle>
          <DialogDescription>
            {aluno.nome_completo} (RM {aluno.rm_aluno}) volta para a lista de ativos e pode receber
            kits e notebooks de novo.
          </DialogDescription>
        </DialogHeader>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <DialogFooter>
          <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          <Button onClick={reativar} disabled={salvando}>
            {salvando ? 'Reativando...' : 'Sim, reativar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
