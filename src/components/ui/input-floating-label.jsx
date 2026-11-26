import { useState } from 'react';

import { BotaoVerSenha } from '@/components/campo-senha';

// Campo com rótulo que "flutua" para a borda (telas de login e de senha).
// Item 41: campo de senha (type="password") ganha sozinho o botão de olho.
export default function InputFloatingLabel({
  id,
  type,
  text,
  value,
  onChange,
  ...props
}) {
  const ehSenha = type === 'password';
  const [senhaVisivel, setSenhaVisivel] = useState(false);

  return (
    <div className="relative w-full">
      <input
        className={`w-full peer px-4 py-2 rounded-md border border-input outline-none focus:border-2 focus:border-ring/50 ${ehSenha ? 'pr-11' : ''}`}
        id={id}
        type={ehSenha && senhaVisivel ? 'text' : type}
        placeholder=""
        value={value}
        onChange={onChange}
        {...props}
      />
      <label
        htmlFor={id}
        className={`absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground cursor-text select-none peer-focus:left-2 peer-focus:top-0 peer-focus:px-1 peer-focus:text-xs peer-focus:text-primary peer-focus:bg-background peer-not-placeholder-shown:left-2 peer-not-placeholder-shown:top-0 peer-not-placeholder-shown:px-1 peer-not-placeholder-shown:text-xs peer-not-placeholder-shown:bg-background transition-all ease-in-out`}
      >
        {text}
      </label>
      {ehSenha && (
        <BotaoVerSenha
          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground"
          visivel={senhaVisivel}
          onAlternar={() => setSenhaVisivel((atual) => !atual)}
          controla={id}
        />
      )}
    </div>
  );
}
