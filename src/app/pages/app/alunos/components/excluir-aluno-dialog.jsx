import ExcluirDeVezDialog from '@/components/excluir-de-vez-dialog';
import { conferirExclusaoAluno, deletarAluno } from '@/lib/api';
import { avisar, ALUNOS_ALTERADOS } from '@/lib/eventos';

// "Excluir de vez" (item 16c): só para o Mestre, em aluno inativo que nunca
// pegou notebook nem recebeu kit (ex.: cadastrado por engano).
export default function ExcluirAlunoDialog({ aluno }) {
  return (
    <ExcluirDeVezDialog
      nome={aluno.nome_completo}
      descricao={`O aluno ${aluno.nome_completo} (RM ${aluno.rm_aluno})`}
      aviso="O RM fica livre para um novo cadastro."
      conferir={() => conferirExclusaoAluno(aluno.rm_aluno)}
      excluir={() => deletarAluno(aluno.rm_aluno)}
      aoExcluir={() => avisar(ALUNOS_ALTERADOS)}
    />
  );
}
