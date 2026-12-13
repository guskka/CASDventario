import { useRef, useState } from 'react';
import { TrashIcon } from '@phosphor-icons/react/dist/csr/Trash';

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

// "Excluir de vez" (item 16c), usado por alunos, notebooks e administradores.
// Só aparece para o Mestre, em registros inativos. Ao abrir, pergunta à API se
// dá para excluir (conferir):
//   - se não dá, mostra os motivos e só o botão "Fechar";
//   - se dá, pede a confirmação. A API confere tudo de novo ao excluir.
// nome: curto, para o botão e o aviso ("Ana Souza", "Notebook nº 12").
// descricao: o sujeito da frase ("O aluno Ana Souza (RM 2026123)").
// aviso (opcional): o que mais sai junto (ex.: as fotos do notebook).
export default function ExcluirDeVezDialog({
  nome,
  descricao,
  aviso,
  conferir,
  excluir,
  aoExcluir,
}) {
  const [aberta, setAberta] = useState(false);
  const [conferencia, setConferencia] = useState(null); // null = conferindo
  const [erro, setErro] = useState('');
  const [excluindo, setExcluindo] = useState(false);
  const pedido = useRef(0);

  async function abrirOuFechar(abrir) {
    setAberta(abrir);
    if (!abrir) return;
    const meu = ++pedido.current;
    setErro('');
    setConferencia(null);
    try {
      const resultado = await conferir();
      if (meu === pedido.current) setConferencia(resultado);
    } catch (err) {
      if (meu === pedido.current) setErro(err.message);
    }
  }

  async function confirmar() {
    setErro('');
    setExcluindo(true);
    try {
      await excluir();
      toast.add({ type: 'success', description: `${nome} não está mais no sistema.` });
      setAberta(false);
      aoExcluir();
    } catch (err) {
      setErro(err.message);
    } finally {
      setExcluindo(false);
    }
  }

  const pode = conferencia?.podeExcluir === true;
  const impedido = conferencia?.podeExcluir === false;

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
                  className="text-destructive"
                  aria-label={`Excluir de vez ${nome}`}
                />
              }
            />
          }
        >
          <TrashIcon />
        </TooltipTrigger>
        <TooltipContent>Excluir de vez</TooltipContent>
      </Tooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{impedido ? 'Não dá para excluir de vez' : 'Excluir de vez?'}</DialogTitle>
          {!conferencia && !erro && (
            <DialogDescription>Conferindo se dá para excluir...</DialogDescription>
          )}
          {pode && (
            <DialogDescription>
              {descricao} será apagado do sistema para sempre. Não dá para desfazer.
            </DialogDescription>
          )}
          {impedido && (
            <DialogDescription>{descricao} não pode ser excluído de vez:</DialogDescription>
          )}
        </DialogHeader>

        {pode && (
          <div className="space-y-2 text-sm">
            {aviso && <p>{aviso}</p>}
            <p className="text-muted-foreground">As ações antigas continuam nos Logs.</p>
          </div>
        )}
        {impedido && (
          <div className="space-y-2 text-sm">
            <ul className="list-disc space-y-1 pl-5">
              {conferencia.impedimentos.map((motivo) => (
                <li key={motivo}>{motivo}</li>
              ))}
            </ul>
            <p className="text-muted-foreground">
              Nada foi apagado: o registro continua guardado com todo o histórico.
            </p>
          </div>
        )}
        {erro && <p className="text-sm text-destructive">{erro}</p>}

        <DialogFooter>
          {pode ? (
            <>
              <DialogClose render={<Button variant="outline">Cancelar</Button>} />
              <Button variant="destructive" onClick={confirmar} disabled={excluindo}>
                {excluindo ? 'Excluindo...' : 'Sim, excluir de vez'}
              </Button>
            </>
          ) : (
            <DialogClose render={<Button variant="outline">Fechar</Button>} />
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
