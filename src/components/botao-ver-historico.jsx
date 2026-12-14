import { Link } from 'react-router-dom';
import { ClipboardTextIcon } from '@phosphor-icons/react/dist/csr/ClipboardText';

import { buttonVariants } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

// "Ver histórico" (item 22c, só para o Mestre): abre a aba Logs já filtrada
// em um aluno (aluno = RM) ou em um notebook (notebook = id), com tudo sobre
// ele: o cadastro, os empréstimos, as devoluções, as entregas e os consertos.
// É um link (dá para abrir em outra aba), com a cara dos outros botões da linha.
// nome: o nome do aluno (só para o leitor de tela).
export default function BotaoVerHistorico({ aluno, notebook, nome }) {
  const filtro = aluno ? `aluno=${aluno}` : `notebook=${notebook}`;
  const deQuem = aluno ? `de ${nome}` : `do notebook nº ${notebook}`;
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Link
            to={`/usermanagement?aba=logs&${filtro}`}
            aria-label={`Ver histórico ${deQuem}`}
            className={buttonVariants({ variant: 'ghost', size: 'icon' })}
          />
        }
      >
        <ClipboardTextIcon />
      </TooltipTrigger>
      <TooltipContent>Ver histórico</TooltipContent>
    </Tooltip>
  );
}
