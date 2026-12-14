import ExcluirDeVezDialog from '@/components/excluir-de-vez-dialog';
import { conferirExclusaoUsuario, deletarUsuario } from '@/lib/api';
import { avisar, USUARIOS_ALTERADOS } from '@/lib/eventos';

// "Excluir de vez" (item 16c): administrador inativo sem nenhuma ação nos Logs
// (ex.: convite enviado por engano: primeiro "Inativar", depois este botão).
export default function ExcluirAdminDialog({ user }) {
  return (
    <ExcluirDeVezDialog
      nome={user.name}
      descricao={`O administrador ${user.name} (${user.email})`}
      aviso="A pessoa não poderá mais entrar com este email. Para voltar, precisará de um convite novo."
      conferir={() => conferirExclusaoUsuario(user.id)}
      excluir={() => deletarUsuario(user.id)}
      aoExcluir={() => avisar(USUARIOS_ALTERADOS)}
    />
  );
}
