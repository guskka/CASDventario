import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { CHAVE_SESSAO, lerSessao, usuarioLogado } from '@/lib/api';

// Telas abertas sem login: não são puxadas quando a sessão muda em outra aba
// (ex.: alguém definindo a senha pelo link do email).
const PAGINAS_PUBLICAS = ['/signin', '/signup', '/forgotpassword', '/definir-senha'];

// Item 36: uma conta por navegador. Quando o login muda em OUTRA aba (o evento
// "storage" só chega nas outras abas), esta aba acompanha:
//  - "Sair" (ou sessão vencida) lá: as páginas internas vão para o login;
//  - entrou outra conta lá: esta aba recarrega já com a conta nova;
//  - entrou alguém enquanto esta aba estava no login: vai para a página inicial.
// Mudanças da mesma conta (ex.: nome editado no Perfil) não recarregam nada.
export default function SincronizarSessao() {
  const navigate = useNavigate();

  useEffect(() => {
    function aoMudarSessao(evento) {
      // key null = o armazenamento inteiro foi limpo
      if (evento.key !== CHAVE_SESSAO && evento.key !== null) return;

      const antes = lerSessao(evento.oldValue);
      const depois = usuarioLogado();
      const pagina = window.location.pathname;
      const publica = PAGINAS_PUBLICAS.includes(pagina);

      if (!depois) {
        if (!publica) navigate('/signin', { replace: true });
      } else if (pagina === '/signin') {
        navigate('/', { replace: true });
      } else if (!publica && antes?.id_usuario !== depois.id_usuario) {
        window.location.reload();
      }
    }

    window.addEventListener('storage', aoMudarSessao);
    return () => window.removeEventListener('storage', aoMudarSessao);
  }, [navigate]);

  return null;
}
