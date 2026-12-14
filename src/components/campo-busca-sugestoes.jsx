import { useEffect, useId, useState } from 'react';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Campo de busca com sugestões enquanto a pessoa digita (janela "Gerar
// relatório", item 18c). Diferente do BuscaAluno: o texto digitado já vale
// como busca, e escolher uma sugestão só troca o texto pelo nome completo.
// sugestoes = [{ texto, detalhe? }], já filtradas pelo que foi digitado
// (lib/relatorio-escolhas.js, sugestoesDaBusca). Sem sugestão, a lista não abre.
// Teclado: ↑ ↓ andam pela lista, Enter escolhe, Esc fecha só a lista (a
// janela continua aberta). Segue o padrão "combobox" de acessibilidade.
export default function CampoBuscaSugestoes({
  id,
  label,
  placeholder,
  valor,
  onChange,
  sugestoes,
  rotuloLista = 'Sugestões',
}) {
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(-1); // -1 = nenhuma (Enter não troca o texto)
  const idLista = useId();
  const idOpcao = (i) => `${idLista}-opcao-${i}`;

  const mostrarLista = aberta && valor.trim() !== '' && sugestoes.length > 0;
  const idAtiva = mostrarLista && sugestoes[ativa] ? idOpcao(ativa) : null;

  // Mantém a sugestão ativa visível quando a lista tem rolagem.
  useEffect(() => {
    if (idAtiva) document.getElementById(idAtiva)?.scrollIntoView({ block: 'nearest' });
  }, [idAtiva]);

  function escolher(sugestao) {
    onChange(sugestao.texto);
    setAberta(false);
    setAtiva(-1);
  }

  function teclar(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!mostrarLista) {
        setAberta(true);
        return;
      }
      const ultima = sugestoes.length - 1;
      setAtiva((atual) =>
        event.key === 'ArrowDown'
          ? atual >= ultima
            ? 0
            : atual + 1
          : atual <= 0
            ? ultima
            : atual - 1,
      );
    } else if (event.key === 'Enter' && mostrarLista) {
      event.preventDefault();
      if (sugestoes[ativa]) escolher(sugestoes[ativa]);
      else setAberta(false);
    } else if (event.key === 'Escape' && mostrarLista) {
      event.preventDefault();
      event.stopPropagation();
      setAberta(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {/* relative: a lista se posiciona logo abaixo do campo, por cima do resto */}
      <div className="relative">
        <Input
          id={id}
          autoComplete="off"
          placeholder={placeholder}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={mostrarLista}
          aria-controls={idLista}
          aria-activedescendant={idAtiva ?? undefined}
          value={valor}
          onChange={(e) => {
            onChange(e.target.value);
            setAtiva(-1);
            setAberta(true);
          }}
          onKeyDown={teclar}
          onBlur={() => setAberta(false)}
        />
        {mostrarLista && (
          <ul
            id={idLista}
            role="listbox"
            aria-label={rotuloLista}
            className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
          >
            {sugestoes.map((s, i) => (
              <li
                key={`${s.texto}-${s.detalhe ?? ''}`}
                id={idOpcao(i)}
                role="option"
                aria-selected={i === ativa}
                className={`cursor-pointer rounded-sm px-3 py-2 text-sm ${i === ativa ? 'bg-accent text-accent-foreground' : ''}`}
                // mousedown: escolhe antes de o campo perder o foco (e fechar a lista)
                onMouseDown={(e) => {
                  e.preventDefault();
                  escolher(s);
                }}
                onMouseMove={() => setAtiva(i)}
              >
                {s.texto}
                {s.detalhe && <span className="text-muted-foreground"> ({s.detalhe})</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
