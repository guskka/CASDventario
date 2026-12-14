import { useState } from 'react';
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye';
import { EyeSlashIcon } from '@phosphor-icons/react/dist/csr/EyeSlash';

import { Button } from '@/components/ui/button';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group';

// Botão de olho que mostra ou esconde a senha digitada (item 41).
// visivel = a senha está aparecendo; onAlternar() troca; controla = id do campo.
// O nome muda junto ("Mostrar senha" / "Ocultar senha"), para leitores de tela.
export function BotaoVerSenha({ visivel, onAlternar, controla, emGrupo = false, className }) {
  const Botao = emGrupo ? InputGroupButton : Button;
  return (
    <Botao
      type="button"
      variant="ghost"
      size={emGrupo ? 'icon-xs' : 'icon-sm'}
      className={className}
      aria-label={visivel ? 'Ocultar senha' : 'Mostrar senha'}
      aria-controls={controla}
      onClick={onAlternar}
    >
      {visivel ? <EyeSlashIcon /> : <EyeIcon />}
    </Botao>
  );
}

// Campo de senha com o botão de olho, no estilo dos campos das janelas
// (troca de senha e desativar conta, no Perfil). Recebe as mesmas
// propriedades de um <Input> (id, value, onChange, autoComplete...).
export default function CampoSenha(props) {
  const [visivel, setVisivel] = useState(false);
  return (
    <InputGroup>
      <InputGroupInput {...props} type={visivel ? 'text' : 'password'} />
      <InputGroupAddon align="inline-end">
        <BotaoVerSenha
          emGrupo
          visivel={visivel}
          onAlternar={() => setVisivel((atual) => !atual)}
          controla={props.id}
        />
      </InputGroupAddon>
    </InputGroup>
  );
}
