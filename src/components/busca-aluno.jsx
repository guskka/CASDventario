import { useEffect, useId, useRef, useState } from 'react';
import { XIcon } from '@phosphor-icons/react/dist/csr/X';

import { Field } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

const MAXIMO_SUGESTOES = 6;

// Campo para escolher um aluno digitando o nome ou o RM (mostra até 6 sugestões).
// alunos = lista onde procurar; aluno = escolhido (ou null); onChange(aluno | null).
// Usado nas janelas de Entrega de kits e de Empréstimo de notebook.
// Item 33: as sugestões abrem por cima (sem empurrar o resto da janela), e dá
// para escolher com as setas ↑ ↓ e Enter; Esc fecha só a lista. Segue o padrão
// "combobox" de acessibilidade: o foco fica no campo, e o leitor de tela anuncia
// a sugestão ativa (aria-activedescendant).
export default function BuscaAluno({ id, alunos, aluno, onChange, label = 'Aluno' }) {
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState(false);
  const [ativa, setAtiva] = useState(0);
  const idLista = useId();
  const campo = useRef(null);
  const botaoTrocar = useRef(null);
  // Depois de escolher ou trocar, para onde o foco vai (só quando foi aqui dentro).
  const focarDepois = useRef(null);

  useEffect(() => {
    if (focarDepois.current === 'trocar') botaoTrocar.current?.focus();
    if (focarDepois.current === 'campo') campo.current?.focus();
    focarDepois.current = null;
  }, [aluno]);

  const termo = busca.trim().toLowerCase();
  const sugestoes = termo
    ? alunos
        .filter(
          (a) =>
            a.nome_completo.toLowerCase().includes(termo) || String(a.rm_aluno).includes(termo),
        )
        .slice(0, MAXIMO_SUGESTOES)
    : [];
  const mostrarLista = aberta && termo !== '';
  const idOpcao = (i) => `${idLista}-opcao-${i}`;

  function escolher(a) {
    focarDepois.current = 'trocar';
    setBusca('');
    setAberta(false);
    onChange(a);
  }

  function trocar() {
    focarDepois.current = 'campo';
    onChange(null);
  }

  function teclar(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!mostrarLista) {
        setAberta(true);
        return;
      }
      if (sugestoes.length === 0) return;
      const passo = event.key === 'ArrowDown' ? 1 : -1;
      setAtiva((atual) => (atual + passo + sugestoes.length) % sugestoes.length);
    } else if (event.key === 'Enter') {
      // Enter escolhe a sugestão ativa (e nunca envia o formulário daqui).
      event.preventDefault();
      if (mostrarLista && sugestoes[ativa]) escolher(sugestoes[ativa]);
    } else if (event.key === 'Escape' && mostrarLista) {
      // Esc fecha só a lista; a janela continua aberta.
      event.preventDefault();
      event.stopPropagation();
      setAberta(false);
    }
  }

  // Mantém a sugestão ativa visível quando a lista tem rolagem.
  const idAtiva = mostrarLista ? idOpcao(ativa) : null;
  useEffect(() => {
    if (idAtiva) document.getElementById(idAtiva)?.scrollIntoView({ block: 'nearest' });
  }, [idAtiva]);

  return (
    <Field>
      <Label htmlFor={id}>
        {label}
        <span className="text-destructive">*</span>
      </Label>
      {aluno ? (
        <div className="flex items-center justify-between rounded-md border px-3 py-2">
          <span>
            {aluno.nome_completo}{' '}
            <span className="text-muted-foreground">(RM {aluno.rm_aluno})</span>
          </span>
          <Button
            ref={botaoTrocar}
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Trocar aluno"
            onClick={trocar}
          >
            <XIcon />
          </Button>
        </div>
      ) : (
        // relative: a lista se posiciona logo abaixo do campo, por cima do resto
        <div className="relative">
          <Input
            ref={campo}
            id={id}
            autoComplete="off"
            placeholder="Digite o nome ou o RM do aluno"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={mostrarLista}
            aria-controls={idLista}
            aria-activedescendant={mostrarLista && sugestoes.length ? idOpcao(ativa) : undefined}
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setAtiva(0);
              setAberta(true);
            }}
            onKeyDown={teclar}
            onBlur={() => setAberta(false)}
          />
          {mostrarLista && (
            <div className="absolute inset-x-0 top-full z-50 mt-1 max-h-64 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
              {sugestoes.length > 0 ? (
                <ul id={idLista} role="listbox" aria-label="Alunos encontrados">
                  {sugestoes.map((a, i) => (
                    <li
                      key={a.rm_aluno}
                      id={idOpcao(i)}
                      role="option"
                      aria-selected={i === ativa}
                      className={`cursor-pointer rounded-sm px-3 py-2 ${i === ativa ? 'bg-accent text-accent-foreground' : ''}`}
                      // mousedown: escolhe antes de o campo perder o foco (e fechar a lista)
                      onMouseDown={(e) => {
                        e.preventDefault();
                        escolher(a);
                      }}
                      onMouseMove={() => setAtiva(i)}
                    >
                      {a.nome_completo}{' '}
                      <span className="text-muted-foreground">(RM {a.rm_aluno})</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p id={idLista} className="px-3 py-2 text-sm text-muted-foreground">
                  Nenhum aluno ativo encontrado.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Field>
  );
}
