import { useState } from 'react';
import { ArrowUDownLeftIcon } from '@phosphor-icons/react/dist/csr/ArrowUDownLeft';
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle';
import { WrenchIcon } from '@phosphor-icons/react/dist/csr/Wrench';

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
import { Field, FieldGroup } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import PainelFotos from '@/components/painel-fotos';
import { registrarDevolucao } from '@/lib/api';
import { MIN_FOTOS, urlFoto, useFotosNovas } from '@/lib/fotos';
import { avisar, EMPRESTIMOS_ALTERADOS, NOTEBOOKS_ALTERADOS } from '@/lib/eventos';
import ChecklistCampos from '@/components/checklist-campos';
import { formatarDataSemHora, hojeMaisDias } from '@/lib/datas';
import { checklistParaFormulario, partesComDano } from '@/lib/checklist';

// Janela "Registrar devolução": checklist de volta (começa igual ao da saída,
// é só mudar o que estiver diferente), de 1 a 8 fotos de como o notebook
// voltou (item 25), com as fotos da saída ao lado para comparar, e mostra
// para onde o notebook vai.
export default function DevolucaoDialog({ emprestimo }) {
  const saida = checklistParaFormulario(emprestimo.checklist_saida);

  const [aberta, setAberta] = useState(false);
  const [data, setData] = useState('');
  const [checklist, setChecklist] = useState(saida);
  const [observacoes, setObservacoes] = useState('');
  const [manutencao, setManutencao] = useState(false);
  const fotos = useFotosNovas();
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function abrirOuFechar(abrir) {
    if (abrir) {
      setData(hojeMaisDias(0));
      setChecklist(checklistParaFormulario(emprestimo.checklist_saida));
      setObservacoes('');
      setManutencao(false);
      fotos.limpar();
      setErro('');
    }
    setAberta(abrir);
  }

  // Mesma regra do backend (D7): com dano, vai para manutenção.
  const comDano = partesComDano(checklist);
  const vaiParaManutencao = comDano.length > 0 || manutencao;

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');
    if (fotos.fotos.length < MIN_FOTOS) {
      setErro('Adicione pelo menos 1 foto de como o notebook voltou (botão "Enviar imagem").');
      return;
    }

    const dados = {
      emprestimoId: emprestimo.id_emprestimo_notebook,
      checklist: { ...checklist, observacoes: observacoes.trim() || null },
      enviarParaManutencao: manutencao,
    };
    // Devolução de outro dia: meio-dia daquela data (evita problemas de fuso).
    if (data && data !== hojeMaisDias(0)) {
      dados.dataDevolucao = `${data}T12:00:00`;
    }

    setSalvando(true);
    try {
      const devolucao = await registrarDevolucao(
        dados,
        fotos.fotos.map((f) => f.blob),
      );
      toast.add({
        type: 'success',
        description: devolucao.motivo_manutencao
          ? `Devolução registrada. O notebook foi para manutenção (${devolucao.motivo_manutencao}).`
          : 'Devolução registrada. O notebook voltou a ficar disponível.',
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
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Registrar devolução do empréstimo nº ${emprestimo.id_emprestimo_notebook}`}
          />
        }
      >
        <ArrowUDownLeftIcon />
      </DialogTrigger>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrar devolução</DialogTitle>
          <DialogDescription>
            {emprestimo.descricao}. Emprestado em{' '}
            {new Date(emprestimo.data_entrega).toLocaleDateString('pt-BR')}, para devolver até{' '}
            {formatarDataSemHora(emprestimo.previsao_devolucao)}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          {erro && <p className="mb-4 text-sm text-destructive">{erro}</p>}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
            <FieldGroup className="min-w-0">
              <Field>
                <Label htmlFor="devolucao-data">Data da devolução</Label>
                <Input
                  id="devolucao-data"
                  type="date"
                  max={hojeMaisDias(0)}
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                />
              </Field>

              <div className="space-y-2">
                <h4 className="font-semibold">Checklist de devolução</h4>
                <p className="text-sm text-muted-foreground">
                  Já vem igual ao checklist de saída: mude só o que estiver diferente agora.
                </p>
                <ChecklistCampos
                  prefixo="volta"
                  valores={checklist}
                  onChange={(chave, valor) =>
                    setChecklist((atual) => ({ ...atual, [chave]: valor }))
                  }
                  observacoes={observacoes}
                  onObservacoes={setObservacoes}
                  referencia={saida}
                />
              </div>

              {/* Para onde o notebook vai depois da devolução */}
              <div
                className={`flex items-start gap-3 rounded-md border p-3 ${vaiParaManutencao ? 'border-destructive/50' : ''}`}
              >
                {vaiParaManutencao ? (
                  <WrenchIcon className="mt-0.5 shrink-0 text-destructive" />
                ) : (
                  <CheckCircleIcon weight="fill" className="mt-0.5 shrink-0 text-primary" />
                )}
                <div className="space-y-2 text-sm">
                  <p>
                    O notebook vai ficar:{' '}
                    <strong>{vaiParaManutencao ? 'Em manutenção' : 'Disponível'}</strong>
                    {comDano.length > 0 && ` (com dano: ${comDano.join(', ')})`}
                  </p>
                  {comDano.length === 0 && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={manutencao}
                        onChange={(e) => setManutencao(e.target.checked)}
                      />
                      Mandar para manutenção mesmo assim (ex: faltou o carregador)
                    </label>
                  )}
                </div>
              </div>
            </FieldGroup>
            <aside className="min-w-0 space-y-6 lg:sticky lg:top-0 lg:self-start">
              <PainelFotos
                titulo="Fotos na devolução"
                obrigatorio
                dica="De 1 a 8 fotos de como o notebook voltou."
                fotos={fotos.fotos}
                onEscolher={(blobs) => {
                  setErro('');
                  fotos.adicionar(blobs);
                }}
                onRemover={fotos.remover}
              />
              {emprestimo.checklist_saida?.fotos?.length > 0 && (
                <PainelFotos
                  titulo="Como ele saiu"
                  fotos={emprestimo.checklist_saida.fotos.map((f) => ({
                    chave: f.id_foto_notebook,
                    src: urlFoto(f.url_foto),
                  }))}
                />
              )}
            </aside>
          </div>
          <DialogFooter className="mt-4">
            <Button type="submit" disabled={salvando}>
              {salvando ? 'Registrando...' : 'Registrar devolução'}
            </Button>
            <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
