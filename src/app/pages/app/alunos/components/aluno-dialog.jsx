import { useState } from 'react';
import { PencilSimpleIcon, PlusIcon } from '@phosphor-icons/react';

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
import { Field, FieldDescription, FieldGroup } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import CampoSelect from '@/components/campo-select';
import { toast } from '@/components/ui/toast';
import { atualizarAluno, cadastrarAluno } from '@/lib/api';
import {
  dicaRm,
  emailInstitucional,
  limparRm,
  MENSAGEM_RM,
  MENSAGEM_SOBRENOME,
  rmValido,
  temSobrenome,
} from '@/lib/aluno';
import { avisar, ALUNOS_ALTERADOS } from '@/lib/eventos';
import { CURSOS, SEM_TURMA, STATUS_ALUNO, TURMAS } from '../alunos-textos';

const AVISO_AMARELO =
  'rounded-md bg-yellow-500/15 px-2.5 py-1.5 text-sm text-yellow-700 dark:text-yellow-400';

// Janela de cadastrar (sem "aluno") ou editar (com "aluno") um aluno.
// Mesmo modelo das janelas da tela de Administradores.
export default function AlunoDialog({ aluno }) {
  const editando = Boolean(aluno);

  const [aberta, setAberta] = useState(false);
  const [rm, setRm] = useState('');
  const [nome, setNome] = useState('');
  const [curso, setCurso] = useState(null);
  const [turma, setTurma] = useState(SEM_TURMA);
  const [status, setStatus] = useState('ATIVO');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Toda vez que a janela abre, começa vazia (cadastro) ou com os dados do aluno (edição).
  function abrirOuFechar(abrir) {
    if (abrir) {
      setRm(aluno ? String(aluno.rm_aluno) : '');
      setNome(aluno?.nome_completo ?? '');
      setCurso(aluno?.curso ?? null);
      setTurma(aluno?.turma ?? SEM_TURMA);
      setStatus(aluno?.status ?? 'ATIVO');
      setErro('');
    }
    setAberta(abrir);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');

    // O RM só é digitado no cadastro; na edição ele fica travado como está.
    if (!editando && !rmValido(rm)) {
      setErro(MENSAGEM_RM);
      return;
    }
    // Sobrenome: obrigatório, porque o email é montado com ele.
    if (!temSobrenome(nome)) {
      setErro(MENSAGEM_SOBRENOME);
      return;
    }
    if (!curso) {
      setErro('Selecione o curso.');
      return;
    }

    // Sem email: a API monta pelo padrão (item 28).
    const dados = {
      nome: nome.trim(),
      curso,
      turma: turma === SEM_TURMA ? null : turma,
      status,
    };

    setSalvando(true);
    try {
      if (editando) {
        await atualizarAluno(aluno.rm_aluno, dados);
      } else {
        await cadastrarAluno({ rm: Number(rm), ...dados });
      }
      toast.add({
        type: 'success',
        description: editando ? 'Aluno editado com sucesso.' : 'Aluno cadastrado com sucesso.',
      });
      avisar(ALUNOS_ALTERADOS);
      setAberta(false);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const dica = editando ? null : dicaRm(rm);
  const faltaSobrenome = nome.trim() !== '' && !temSobrenome(nome);

  // O email que vai ser salvo: montado com o nome e o RM (só leitura).
  const email =
    editando || rmValido(rm) ? emailInstitucional(nome, editando ? aluno.rm_aluno : rm) : null;
  // Na edição, avisa quando o email vai mudar (por exemplo, porque o nome mudou).
  const emailVaiMudar = editando && email && email !== aluno.email;

  return (
    <Dialog open={aberta} onOpenChange={abrirOuFechar}>
      {editando ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon" aria-label={`Editar ${aluno.nome_completo}`} />}
        >
          <PencilSimpleIcon />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant="secondary" size="lg" />}>
          <PlusIcon />
          Adicionar Aluno
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editando ? 'Editar Aluno' : 'Adicionar Aluno'}</DialogTitle>
          <DialogDescription>
            {editando
              ? 'O RM não pode ser alterado.'
              : 'Preencha os campos para cadastrar um novo aluno.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <Field>
              <Label htmlFor="aluno-rm">
                RM<span className="text-destructive">*</span>
              </Label>
              <Input
                id="aluno-rm"
                inputMode="numeric"
                autoComplete="off"
                required
                disabled={editando}
                value={rm}
                onChange={(e) => setRm(limparRm(e.target.value))}
                aria-invalid={dica?.erro || undefined}
                aria-describedby={editando ? undefined : 'aluno-rm-dica'}
              />
              {!editando && (
                <FieldDescription
                  id="aluno-rm-dica"
                  className={dica.erro ? 'text-destructive' : undefined}
                >
                  {dica.texto}
                </FieldDescription>
              )}
            </Field>
            <Field>
              <Label htmlFor="aluno-nome">
                Nome completo<span className="text-destructive">*</span>
              </Label>
              <Input
                id="aluno-nome"
                required
                maxLength={80}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                aria-describedby={faltaSobrenome ? 'aluno-nome-dica' : undefined}
              />
              {faltaSobrenome && (
                <FieldDescription id="aluno-nome-dica">
                  Digite também o sobrenome: o email é montado com ele.
                </FieldDescription>
              )}
            </Field>
            <Field>
              <Label htmlFor="aluno-email">Email</Label>
              {/* Só leitura (item 28): <output> mostra o email montado; o texto quebra
                  linha em qualquer ponto, para um email comprido não ficar cortado. */}
              <output
                id="aluno-email"
                htmlFor="aluno-rm aluno-nome"
                aria-describedby="aluno-email-dica"
                className={`block min-h-8 rounded-lg border border-input bg-input/50 px-2.5 py-1.5 text-sm [overflow-wrap:anywhere] dark:bg-input/80 ${email ? '' : 'text-muted-foreground'}`}
              >
                {email ?? (editando ? aluno.email : 'Preencha o RM e o nome com sobrenome.')}
              </output>
              {emailVaiMudar ? (
                <p id="aluno-email-dica" className={AVISO_AMARELO}>
                  Ao salvar, o email muda. O atual é{' '}
                  <strong className="font-medium [overflow-wrap:anywhere]">{aluno.email}</strong>.
                </p>
              ) : (
                <FieldDescription id="aluno-email-dica">
                  Montado sozinho com o nome e o RM. Não pode ser editado.
                </FieldDescription>
              )}
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <CampoSelect
                id="aluno-curso"
                label="Curso"
                obrigatorio
                opcoes={CURSOS}
                valor={curso}
                onChange={setCurso}
                placeholder="Selecione"
              />
              <CampoSelect
                id="aluno-turma"
                label="Turma"
                opcoes={TURMAS}
                valor={turma}
                onChange={setTurma}
              />
              <CampoSelect
                id="aluno-status"
                label="Status"
                opcoes={STATUS_ALUNO}
                valor={status}
                onChange={setStatus}
              />
            </div>
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Salvando...' : editando ? 'Salvar' : 'Cadastrar'}
            </Button>
            <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
