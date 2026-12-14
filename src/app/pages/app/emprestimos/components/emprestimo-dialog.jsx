import { useRef, useState } from 'react';
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus';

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
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import CampoSelect from '@/components/campo-select';
import BuscaAluno from '@/components/busca-aluno';
import PainelFotos from '@/components/painel-fotos';
import { MIN_FOTOS, useFotosNovas } from '@/lib/fotos';
import {
  estadoAtualNotebook,
  listarAlunos,
  listarEmprestimos,
  listarNotebooks,
  registrarEmprestimo,
} from '@/lib/api';
import { avisar, EMPRESTIMOS_ALTERADOS, NOTEBOOKS_ALTERADOS } from '@/lib/eventos';
import { ChecklistLeitura } from '@/components/checklist-campos';
import { PRAZO_PADRAO_DIAS } from '../emprestimos-textos';
import { checklistParaFormulario, origemDoEstado } from '@/lib/checklist';
import { hojeMaisDias } from '@/lib/datas';

// Janela "Novo Empréstimo": aluno + notebook disponível + previsão de
// devolução + checklist de saída + de 1 a 8 fotos de como ele está saindo
// (item 25).
// Item 32: o checklist de saída é só para ver. Ele mostra o estado atual do
// notebook (cadastro, última devolução ou último conserto), e a API copia esse
// estado. Só as observações da saída são escritas aqui.
export default function EmprestimoDialog() {
  const [aberta, setAberta] = useState(false);
  const [alunos, setAlunos] = useState([]);
  const [notebooks, setNotebooks] = useState([]);
  const [aluno, setAluno] = useState(null);
  const [notebookId, setNotebookId] = useState(null);
  // estado atual do notebook escolhido: undefined = carregando (ou nenhum
  // notebook escolhido); null = notebook sem estado registrado; objeto = o estado
  const [estado, setEstado] = useState(undefined);
  // o notebook da última busca: uma resposta atrasada de outro notebook é ignorada
  const ultimoPedido = useRef(null);
  const [previsao, setPrevisao] = useState('');
  const [observacoes, setObservacoes] = useState('');
  const fotos = useFotosNovas();
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function abrirOuFechar(abrir) {
    if (abrir) {
      setAluno(null);
      setNotebookId(null);
      setEstado(undefined);
      ultimoPedido.current = null;
      setPrevisao(hojeMaisDias(PRAZO_PADRAO_DIAS));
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

  // Ao escolher o notebook, busca o estado atual das peças para mostrar.
  function escolherNotebook(id) {
    setNotebookId(id);
    setEstado(undefined);
    ultimoPedido.current = id;
    if (!id) return;
    estadoAtualNotebook(Number(id))
      .then((resposta) => {
        if (ultimoPedido.current === id) setEstado(resposta.estado);
      })
      .catch((err) => {
        if (ultimoPedido.current === id) setErro(err.message);
      });
  }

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
    if (!estado) {
      setErro(
        estado === null
          ? 'Este notebook não tem o estado das peças registrado. Registre em Notebooks antes de emprestar.'
          : 'Aguarde carregar o estado do notebook.',
      );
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
          observacoes: observacoes.trim() || null,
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
                  onChange={escolherNotebook}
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

              <section className="space-y-2" aria-labelledby="saida-titulo">
                <h4 id="saida-titulo" className="font-semibold">
                  Checklist de saída
                </h4>
                {!notebookId ? (
                  <p className="text-sm text-muted-foreground">
                    Escolha o notebook para ver o estado das peças.
                  </p>
                ) : estado === undefined ? (
                  <p className="text-sm text-muted-foreground">
                    Carregando o estado do notebook...
                  </p>
                ) : estado === null ? (
                  <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    Este notebook não tem o estado das peças registrado. Em Notebooks, edite-o e
                    registre o estado e as fotos do cadastro antes de emprestar.
                  </p>
                ) : (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Estado {origemDoEstado(estado)}. As peças não mudam aqui: se notar algum dano,
                      não empreste e mude o notebook para Manutenção, em Notebooks. Na devolução, o
                      estado será comparado com este.
                    </p>
                    <ChecklistLeitura valores={checklistParaFormulario(estado)} />
                    {estado.observacoes && (
                      <p className="text-sm break-words">
                        <span className="text-muted-foreground">
                          Observações do último registro:{' '}
                        </span>
                        {estado.observacoes}
                      </p>
                    )}
                    <Field>
                      <Label htmlFor="saida-observacoes">Observações da saída (opcional)</Label>
                      <Textarea
                        id="saida-observacoes"
                        placeholder="Ex: aluno avisado do risco na tampa"
                        value={observacoes}
                        onChange={(e) => setObservacoes(e.target.value)}
                      />
                    </Field>
                  </>
                )}
              </section>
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
            <Button
              type="submit"
              disabled={salvando || notebooks.length === 0 || (notebookId && !estado)}
            >
              {salvando ? 'Registrando...' : 'Registrar empréstimo'}
            </Button>
            <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
