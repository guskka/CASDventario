import { useState } from 'react';
import { PlusIcon } from '@phosphor-icons/react';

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
import { toast } from '@/components/ui/toast';
import CampoSelect from '@/components/campo-select';
import BuscaAluno from '@/components/busca-aluno';
import PainelFotos from '@/components/painel-fotos';
import { MIN_FOTOS, useFotosNovas } from '@/lib/fotos';
import { listarAlunos, listarEmprestimos, listarNotebooks, registrarEmprestimo } from '@/lib/api';
import { avisar, EMPRESTIMOS_ALTERADOS, NOTEBOOKS_ALTERADOS } from '@/lib/eventos';
import ChecklistCampos from './checklist-campos';
import { PRAZO_PADRAO_DIAS, checklistPadrao, hojeMaisDias } from '../emprestimos-textos';

// Janela "Novo Empréstimo": aluno + notebook disponível + previsão de
// devolução + checklist de saída (estado do notebook quando sai) + de 1 a 8
// fotos de como ele está saindo (item 25).
export default function EmprestimoDialog() {
  const [aberta, setAberta] = useState(false);
  const [alunos, setAlunos] = useState([]);
  const [notebooks, setNotebooks] = useState([]);
  const [aluno, setAluno] = useState(null);
  const [notebookId, setNotebookId] = useState(null);
  const [previsao, setPrevisao] = useState('');
  const [checklist, setChecklist] = useState(checklistPadrao());
  const [observacoes, setObservacoes] = useState('');
  const fotos = useFotosNovas();
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function abrirOuFechar(abrir) {
    if (abrir) {
      setAluno(null);
      setNotebookId(null);
      setPrevisao(hojeMaisDias(PRAZO_PADRAO_DIAS));
      setChecklist(checklistPadrao());
      setObservacoes('');
      fotos.limpar();
      setErro('');
      Promise.all([listarAlunos(), listarNotebooks('DISPONIVEL'), listarEmprestimos()])
        .then(([listaAlunos, disponiveis, emprestimos]) => {
          // Só alunos que podem pegar: não inativos e sem empréstimo em aberto.
          const comEmprestimo = new Set(
            emprestimos.filter((e) => e.situacao !== 'DEVOLVIDO').map((e) => e.rm_aluno),
          );
          setAlunos(
            listaAlunos.filter((a) => a.status !== 'INATIVO' && !comEmprestimo.has(a.rm_aluno)),
          );
          setNotebooks(disponiveis);
        })
        .catch((err) => setErro(err.message));
    }
    setAberta(abrir);
  }

  const opcoesNotebook = notebooks.map((nb) => ({
    value: String(nb.id_notebook),
    label: `nº ${nb.id_notebook} · ${nb.modelo} · ${nb.memoria_ram_gb} GB RAM · ${nb.armazenamento_gb} GB`,
  }));

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');

    if (!aluno) {
      setErro('Escolha o aluno.');
      return;
    }
    if (!notebookId) {
      setErro('Escolha o notebook.');
      return;
    }
    if (fotos.fotos.length < MIN_FOTOS) {
      setErro('Adicione pelo menos 1 foto de como o notebook está saindo (botão "Enviar imagem").');
      return;
    }

    setSalvando(true);
    try {
      const emprestimo = await registrarEmprestimo(
        {
          notebookId: Number(notebookId),
          alunoRm: aluno.rm_aluno,
          previsaoDevolucao: previsao,
          checklist: { ...checklist, observacoes: observacoes.trim() || null },
        },
        fotos.fotos.map((f) => f.blob),
      );
      toast.add({
        type: 'success',
        description: `Empréstimo registrado: ${emprestimo.descricao}.`,
      });
      avisar(EMPRESTIMOS_ALTERADOS);
      avisar(NOTEBOOKS_ALTERADOS);
      setAberta(false);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open={aberta} onOpenChange={abrirOuFechar}>
      <DialogTrigger render={<Button variant="secondary" size="lg" />}>
        <PlusIcon />
        Novo Empréstimo
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo Empréstimo</DialogTitle>
          <DialogDescription>
            O notebook passa a constar como emprestado automaticamente. Confira o estado dele antes
            de entregar ao aluno.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          {erro && <p className="mb-4 text-sm text-destructive">{erro}</p>}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <FieldGroup className="min-w-0">
              <BuscaAluno id="emprestimo-aluno" alunos={alunos} aluno={aluno} onChange={setAluno} />

              {notebooks.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Não há notebook disponível no momento.
                </p>
              ) : (
                <CampoSelect
                  id="emprestimo-notebook"
                  label="Notebook (disponíveis)"
                  obrigatorio
                  opcoes={opcoesNotebook}
                  valor={notebookId}
                  onChange={setNotebookId}
                  placeholder="Selecione o notebook"
                />
              )}

              <Field>
                <Label htmlFor="emprestimo-previsao">
                  Devolver até<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="emprestimo-previsao"
                  type="date"
                  required
                  min={hojeMaisDias(0)}
                  value={previsao}
                  onChange={(e) => setPrevisao(e.target.value)}
                />
                <FieldDescription>
                  Sugestão: {PRAZO_PADRAO_DIAS} dias a partir de hoje. Pode mudar.
                </FieldDescription>
              </Field>

              <div className="space-y-2">
                <h4 className="font-semibold">Checklist de saída</h4>
                <p className="text-sm text-muted-foreground">
                  Como o notebook está saindo. Na devolução, o estado será comparado com este.
                </p>
                <ChecklistCampos
                  prefixo="saida"
                  valores={checklist}
                  onChange={(chave, valor) => setChecklist((atual) => ({ ...atual, [chave]: valor }))}
                  observacoes={observacoes}
                  onObservacoes={setObservacoes}
                />
              </div>
            </FieldGroup>
            <aside className="min-w-0 lg:sticky lg:top-0 lg:self-start">
              <PainelFotos
                titulo="Fotos na saída"
                obrigatorio
                dica="De 1 a 8 fotos de como o notebook está saindo. Elas ficam guardadas para comparar na devolução."
                fotos={fotos.fotos}
                onEscolher={(blobs) => {
                  setErro('');
                  fotos.adicionar(blobs);
                }}
                onRemover={fotos.remover}
              />
            </aside>
          </div>
          <DialogFooter className="mt-4">
            <Button type="submit" disabled={salvando || notebooks.length === 0}>
              {salvando ? 'Registrando...' : 'Registrar empréstimo'}
            </Button>
            <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
