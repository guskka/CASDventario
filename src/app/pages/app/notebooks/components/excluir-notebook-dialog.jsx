import ExcluirDeVezDialog from '@/components/excluir-de-vez-dialog';
import { conferirExclusaoNotebook, deletarNotebook } from '@/lib/api';
import { avisar, NOTEBOOKS_ALTERADOS } from '@/lib/eventos';

// "Excluir de vez" (item 16c): só para o Mestre, em notebook inativo que nunca
// foi emprestado (ex.: cadastrado por engano). Os checklists do cadastro e de
// manutenção e as fotos saem junto.
export default function ExcluirNotebookDialog({ notebook }) {
  return (
    <ExcluirDeVezDialog
      nome={`Notebook nº ${notebook.id_notebook}`}
      descricao={`O notebook nº ${notebook.id_notebook} (${notebook.modelo})`}
      aviso="O checklist e as fotos do cadastro também serão apagados."
      conferir={() => conferirExclusaoNotebook(notebook.id_notebook)}
      excluir={() => deletarNotebook(notebook.id_notebook)}
      aoExcluir={() => avisar(NOTEBOOKS_ALTERADOS)}
    />
  );
}
