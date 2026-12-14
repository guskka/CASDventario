import { useState } from 'react';
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/csr/PencilSimple';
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
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import CampoSelect from '@/components/campo-select';
import PainelFotos from '@/components/painel-fotos';
import {
  adicionarFotosNotebook,
  atualizarNotebook,
  cadastrarNotebook,
  estadoAtualNotebook,
  removerFotoNotebook,
} from '@/lib/api';
import { avisar, NOTEBOOKS_ALTERADOS } from '@/lib/eventos';
import { MIN_FOTOS, urlFoto, useFotosNovas } from '@/lib/fotos';
import ChecklistCampos from '@/components/checklist-campos';
import {
  checklistParaFormulario,
  checklistPadrao,
  origemDoEstado,
  partesComDano,
} from '@/lib/checklist';
import { GB_MAXIMO, STATUS_EDITAVEIS, rotuloMotivo } from '../notebooks-textos';

function CampoTexto({ id, label, valor, onChange, maxLength, tipo = 'text', min, dica }) {
  return (
    <Field>
      <Label htmlFor={id}>
        {label}
        <span className="text-destructive">*</span>
      </Label>
      <Input
        id={id}
        type={tipo}
        required
        min={min}
        max={tipo === 'number' ? GB_MAXIMO : undefined}
        maxLength={maxLength}
        value={valor}
        onChange={(e) => onChange(e.target.value)}
      />
      {dica && <FieldDescription>{dica}</FieldDescription>}
    </Field>
  );
}

// Fotos salvas (da API) no formato do painel.
const paraPainel = (fotos) =>
  (fotos ?? []).map((f) => ({ chave: f.id_foto_notebook, src: urlFoto(f.url_foto) }));

// Janela de cadastrar (sem "notebook") ou editar (com "notebook") um notebook.
// Modelo do protótipo prototipo/notebook-registro.png (item 25): à esquerda, a
// configuração e o estado das peças ao chegar na ONG; à direita, as fotos.
//  - Cadastro: estado das peças + de 1 a 8 fotos, obrigatórios.
//  - Edição de notebook com fotos: adicionar/remover foto vale na hora.
//  - Edição de notebook antigo (sem fotos): dá para registrar o estado e as
//    fotos ao salvar (opcional, mas recomendado).
//  - Item 32: ao tirar da manutenção (Manutenção → Disponível), pede o estado
//    das peças depois do conserto. Ele vira o estado atual do notebook, que o
//    próximo empréstimo mostra.
export default function NotebookDialog({ notebook }) {
  const editando = Boolean(notebook);
  const emprestado = notebook?.status === 'INDISPONIVEL';
  const inativo = notebook?.status === 'INATIVO';
  const emManutencao = notebook?.status === 'MANUTENCAO';
  const cadastro = notebook?.cadastro ?? null;
  const registrarCadastro = !cadastro; // novo, ou antigo ainda sem estado/fotos

  const [aberta, setAberta] = useState(false);
  const [modelo, setModelo] = useState('');
  const [processador, setProcessador] = useState('');
  const [memoriaRam, setMemoriaRam] = useState('');
  const [armazenamento, setArmazenamento] = useState('');
  const [placaGrafica, setPlacaGrafica] = useState('');
  const [vram, setVram] = useState('0');
  const [sistemaOperacional, setSistemaOperacional] = useState('');
  const [status, setStatus] = useState('DISPONIVEL');
  const [checklist, setChecklist] = useState(checklistPadrao());
  const [observacoes, setObservacoes] = useState('');
  // Conserto (item 32): estado antes do conserto (undefined = carregando,
  // null = sem estado registrado) e o que for marcado depois do conserto.
  const [estadoAntes, setEstadoAntes] = useState(undefined);
  const [conserto, setConserto] = useState(checklistPadrao());
  const [observacoesConserto, setObservacoesConserto] = useState('');
  const fotosNovas = useFotosNovas();
  const [fotosSalvas, setFotosSalvas] = useState([]);
  const [enviandoFoto, setEnviandoFoto] = useState(false);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function abrirOuFechar(abrir) {
    if (abrir) {
      setModelo(notebook?.modelo ?? '');
      setProcessador(notebook?.processador ?? '');
      setMemoriaRam(notebook ? String(notebook.memoria_ram_gb) : '');
      setArmazenamento(notebook ? String(notebook.armazenamento_gb) : '');
      setPlacaGrafica(notebook?.placa_grafica ?? '');
      setVram(notebook ? String(notebook.vram_gb) : '0');
      setSistemaOperacional(notebook?.sistema_operacional ?? '');
      setStatus(notebook?.status ?? 'DISPONIVEL');
      setChecklist(checklistPadrao());
      setObservacoes('');
      fotosNovas.limpar();
      setFotosSalvas(paraPainel(cadastro?.fotos));
      setErro('');
      setEstadoAntes(undefined);
      setConserto(checklistPadrao());
      setObservacoesConserto('');
      // Em manutenção: já busca o estado atual, ponto de partida do conserto.
      if (emManutencao) {
        estadoAtualNotebook(notebook.id_notebook)
          .then(({ estado }) => {
            setEstadoAntes(estado);
            setConserto(checklistParaFormulario(estado));
          })
          .catch((err) => setErro(err.message));
      }
    }
    setAberta(abrir);
  }

  const saindoDaManutencao = emManutencao && status === 'DISPONIVEL';
  const aindaComDano = saindoDaManutencao ? partesComDano(conserto) : [];

  // Notebook com fotos: adicionar e remover valem na hora (como a foto de perfil).
  async function adicionarSalvas(blobs) {
    setEnviandoFoto(true);
    try {
      const atualizado = await adicionarFotosNotebook(notebook.id_notebook, blobs);
      setFotosSalvas(paraPainel(atualizado.cadastro?.fotos));
      toast.add({
        type: 'success',
        description: blobs.length === 1 ? 'Foto adicionada.' : 'Fotos adicionadas.',
      });
      avisar(NOTEBOOKS_ALTERADOS);
    } finally {
      setEnviandoFoto(false);
    }
  }
  async function removerSalva(idFoto) {
    setEnviandoFoto(true);
    try {
      const atualizado = await removerFotoNotebook(notebook.id_notebook, idFoto);
      setFotosSalvas(paraPainel(atualizado.cadastro?.fotos));
      toast.add({ type: 'success', description: 'Foto removida.' });
      avisar(NOTEBOOKS_ALTERADOS);
    } finally {
      setEnviandoFoto(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');

    const numero = (texto) => Number(texto);
    const inteiroEntre = (texto, min) =>
      Number.isInteger(numero(texto)) && numero(texto) >= min && numero(texto) <= GB_MAXIMO;
    if (!inteiroEntre(memoriaRam, 1) || !inteiroEntre(armazenamento, 1)) {
      setErro('Memória RAM e armazenamento devem ser números inteiros maiores que zero (em GB).');
      return;
    }
    if (!inteiroEntre(vram, 0)) {
      setErro('A memória de vídeo deve ser um número inteiro (0 se a placa for integrada).');
      return;
    }
    if (!editando && fotosNovas.fotos.length < MIN_FOTOS) {
      setErro('Adicione pelo menos 1 foto do notebook (botão "Enviar imagem").');
      return;
    }
    if (saindoDaManutencao && estadoAntes === undefined) {
      setErro('Aguarde carregar o estado das peças.');
      return;
    }

    const dados = {
      modelo: modelo.trim(),
      processador: processador.trim(),
      memoriaRam: numero(memoriaRam),
      armazenamento: numero(armazenamento),
      placaGrafica: placaGrafica.trim(),
      ramPlacaGrafica: numero(vram),
      sistemaOperacional: sistemaOperacional.trim(),
    };
    // Emprestado ou inativo: o status não é enviado (muda pela devolução ou
    // pelo botão Reativar).
    if (!emprestado && !inativo) {
      dados.status = status;
    }
    // Saindo da manutenção: o estado das peças depois do conserto (item 32).
    if (saindoDaManutencao) {
      dados.checklist = { ...conserto, observacoes: observacoesConserto.trim() || null };
    }
    const estado = { ...checklist, observacoes: observacoes.trim() || null };
    const blobs = fotosNovas.fotos.map((f) => f.blob);
    // notebook antigo: registra o estado e as fotos do cadastro, se escolheu fotos
    const registrarFotosAntigo = editando && registrarCadastro && blobs.length > 0;

    setSalvando(true);
    try {
      if (!editando) {
        await cadastrarNotebook({ ...dados, checklist: estado }, blobs);
      } else if (saindoDaManutencao && registrarFotosAntigo) {
        // O cadastro vem primeiro: o estado atual é o registro mais novo, e
        // ele tem de ser o do conserto, não o da chegada na ONG.
        await adicionarFotosNotebook(notebook.id_notebook, blobs, estado);
        await atualizarNotebook(notebook.id_notebook, dados);
      } else {
        await atualizarNotebook(notebook.id_notebook, dados);
        if (registrarFotosAntigo) {
          await adicionarFotosNotebook(notebook.id_notebook, blobs, estado);
        }
      }
      toast.add({
        type: 'success',
        description: editando
          ? 'Notebook editado com sucesso.'
          : 'Notebook cadastrado com sucesso.',
      });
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
      {editando ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon" aria-label={`Editar ${notebook.modelo}`} />}
        >
          <PencilSimpleIcon />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant="secondary" size="lg" />}>
          <PlusIcon />
          Adicionar Notebook
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editando ? `Editar Notebook nº ${notebook.id_notebook}` : 'Registro de Notebook'}
          </DialogTitle>
          <DialogDescription>
            {editando
              ? 'Altere a configuração ou o status do notebook. As fotos do cadastro mudam na hora.'
              : 'Primeiro registro do notebook: configuração, estado das peças e fotos. Ele começa como Disponível.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          {erro && <p className="mb-4 text-sm text-destructive">{erro}</p>}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="min-w-0 space-y-6">
              <FieldGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <CampoTexto
                  id="nb-modelo"
                  label="Modelo"
                  valor={modelo}
                  onChange={setModelo}
                  maxLength={150}
                />
                <CampoTexto
                  id="nb-processador"
                  label="Processador"
                  valor={processador}
                  onChange={setProcessador}
                  maxLength={100}
                />
                <CampoTexto
                  id="nb-ram"
                  label="Memória RAM (GB)"
                  tipo="number"
                  min="1"
                  valor={memoriaRam}
                  onChange={setMemoriaRam}
                />
                <CampoTexto
                  id="nb-armazenamento"
                  label="Armazenamento (GB)"
                  tipo="number"
                  min="1"
                  valor={armazenamento}
                  onChange={setArmazenamento}
                />
                <CampoTexto
                  id="nb-placa"
                  label="Placa de vídeo"
                  valor={placaGrafica}
                  onChange={setPlacaGrafica}
                  maxLength={100}
                />
                <CampoTexto
                  id="nb-vram"
                  label="Memória de vídeo (GB)"
                  tipo="number"
                  min="0"
                  valor={vram}
                  onChange={setVram}
                  dica="Use 0 se a placa for integrada."
                />
                <CampoTexto
                  id="nb-so"
                  label="Sistema operacional"
                  valor={sistemaOperacional}
                  onChange={setSistemaOperacional}
                  maxLength={100}
                />
                {emprestado || inativo ? (
                  <p className="self-end text-sm text-muted-foreground">
                    {emprestado ? (
                      <>
                        Status: <strong>Indisponível (emprestado)</strong>. Volta a ficar disponível
                        sozinho na devolução.
                      </>
                    ) : (
                      <>
                        Status: <strong>Inativo (fora de uso)</strong>, motivo:{' '}
                        {rotuloMotivo(notebook.motivo_inativacao)}. Para voltar a usar, clique em
                        Reativar na lista.
                      </>
                    )}
                  </p>
                ) : (
                  <CampoSelect
                    id="nb-status"
                    label="Status"
                    opcoes={STATUS_EDITAVEIS}
                    valor={status}
                    onChange={setStatus}
                  />
                )}
              </FieldGroup>

              <section className="space-y-2" aria-labelledby="nb-estado-titulo">
                <h4 id="nb-estado-titulo" className="font-semibold">
                  Estado das peças ao chegar na ONG
                </h4>
                {registrarCadastro ? (
                  <>
                    <p className="text-sm text-muted-foreground">
                      {editando
                        ? 'Este notebook foi cadastrado antes das fotos. Para registrar o estado dele, envie também pelo menos 1 foto ao lado.'
                        : 'Como o notebook chegou. Os empréstimos e devoluções serão comparados com este estado.'}
                    </p>
                    <ChecklistCampos
                      prefixo="cadastro"
                      valores={checklist}
                      onChange={(chave, valor) =>
                        setChecklist((atual) => ({ ...atual, [chave]: valor }))
                      }
                      observacoes={observacoes}
                      onObservacoes={setObservacoes}
                    />
                  </>
                ) : (
                  <div className="space-y-1 rounded-md border p-3 text-sm">
                    <p>{cadastro.resumo}</p>
                    {cadastro.observacoes && (
                      <p>
                        <span className="text-muted-foreground">Observações: </span>
                        {cadastro.observacoes}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Registrado em {new Date(cadastro.data_registro).toLocaleDateString('pt-BR')}.
                    </p>
                  </div>
                )}
              </section>

              {saindoDaManutencao && (
                <section className="space-y-2" aria-labelledby="nb-conserto-titulo">
                  <h4 id="nb-conserto-titulo" className="font-semibold">
                    Estado das peças depois do conserto
                  </h4>
                  {estadoAntes === undefined ? (
                    <p className="text-sm text-muted-foreground">
                      Carregando o estado das peças...
                    </p>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        O notebook está saindo da manutenção. Marque como cada peça ficou: este
                        passa a ser o estado atual, que aparece no próximo empréstimo.
                        {estadoAntes && ` Começa igual ao estado ${origemDoEstado(estadoAntes)}.`}
                      </p>
                      <ChecklistCampos
                        prefixo="conserto"
                        valores={conserto}
                        onChange={(chave, valor) =>
                          setConserto((atual) => ({ ...atual, [chave]: valor }))
                        }
                        observacoes={observacoesConserto}
                        onObservacoes={setObservacoesConserto}
                        referencia={estadoAntes ? checklistParaFormulario(estadoAntes) : undefined}
                        rotuloReferencia="Antes do conserto"
                      />
                      {aindaComDano.length > 0 && (
                        <p className="rounded-md bg-yellow-500/15 px-2.5 py-1.5 text-sm text-yellow-700 dark:text-yellow-400">
                          Ainda há peças danificadas ({aindaComDano.join(', ')}). Se o notebook
                          ainda não pode ser emprestado, deixe-o em Manutenção.
                        </p>
                      )}
                    </>
                  )}
                </section>
              )}
            </div>

            <aside className="min-w-0 lg:sticky lg:top-0 lg:self-start">
              {registrarCadastro ? (
                <PainelFotos
                  titulo="Fotos do notebook"
                  obrigatorio={!editando}
                  dica="De 1 a 8 fotos: por fora, aberto e de qualquer detalhe (risco, tecla faltando). No celular, dá para tirar na hora."
                  fotos={fotosNovas.fotos}
                  onEscolher={(blobs) => {
                    setErro('');
                    fotosNovas.adicionar(blobs);
                  }}
                  onRemover={fotosNovas.remover}
                />
              ) : (
                <PainelFotos
                  titulo="Fotos do cadastro"
                  dica="Adicionar ou remover uma foto vale na hora. Fica sempre pelo menos 1."
                  fotos={fotosSalvas}
                  onEscolher={adicionarSalvas}
                  onRemover={removerSalva}
                  podeRemover={fotosSalvas.length > MIN_FOTOS}
                  confirmarRemocao
                  ocupado={enviandoFoto}
                />
              )}
            </aside>
          </div>
          <DialogFooter className="mt-6">
            <Button type="submit" disabled={salvando || enviandoFoto}>
              {salvando ? 'Salvando...' : editando ? 'Salvar' : 'Registrar'}
            </Button>
            <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
