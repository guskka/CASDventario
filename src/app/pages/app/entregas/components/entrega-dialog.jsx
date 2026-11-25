import { useState } from 'react';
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
import BuscaAluno from '@/components/busca-aluno';
import { listarAlunos, listarEstoque, registrarEntrega } from '@/lib/api';
import { avisar, ENTREGAS_ALTERADAS } from '@/lib/eventos';
import {
  formatarDataSemHora,
  hojeCampoData,
  rotuloOrigem,
} from '../../remessas/remessas-textos';

// Janela "Registrar entrega": escolhe o aluno (busca por nome ou RM), o
// material do estoque (só os que têm saldo) e a quantidade.
export default function EntregaDialog() {
  const [aberta, setAberta] = useState(false);
  const [alunos, setAlunos] = useState([]);
  const [estoque, setEstoque] = useState([]);
  const [aluno, setAluno] = useState(null);
  const [estoqueId, setEstoqueId] = useState(null);
  const [quantidade, setQuantidade] = useState('1');
  const [data, setData] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  function abrirOuFechar(abrir) {
    if (abrir) {
      setAluno(null);
      setEstoqueId(null);
      setQuantidade('1');
      setData(hojeCampoData());
      setErro('');
      // Só alunos que podem receber (não inativos) e só material com saldo.
      Promise.all([listarAlunos(), listarEstoque(true)])
        .then(([listaAlunos, itensEstoque]) => {
          setAlunos(listaAlunos.filter((a) => a.status !== 'INATIVO'));
          setEstoque(itensEstoque);
        })
        .catch((err) => setErro(err.message));
    }
    setAberta(abrir);
  }

  const opcoesEstoque = estoque.map((item) => ({
    value: String(item.id_estoque),
    label: `${item.nome} · remessa nº ${item.id_remessa} de ${formatarDataSemHora(item.data_recebimento)} (${rotuloOrigem(item.origem)}) · ${item.qtd_disponivel} disponível(is)`,
  }));
  const itemEscolhido = estoque.find((item) => String(item.id_estoque) === estoqueId);

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');

    const qtd = Number(quantidade);
    if (!aluno) {
      setErro('Escolha o aluno.');
      return;
    }
    if (!itemEscolhido) {
      setErro('Escolha o material.');
      return;
    }
    if (!Number.isInteger(qtd) || qtd < 1) {
      setErro('A quantidade deve ser um número inteiro maior que zero.');
      return;
    }

    const dados = { estoqueId: itemEscolhido.id_estoque, alunoRm: aluno.rm_aluno, qtdEntregue: qtd };
    // Entrega de outro dia: meio-dia daquela data (evita problemas de fuso).
    if (data && data !== hojeCampoData()) {
      dados.dataEntrega = `${data}T12:00:00`;
    }

    setSalvando(true);
    try {
      const entrega = await registrarEntrega(dados);
      toast.add({ type: 'success', description: `Entrega registrada: ${entrega.descricao}.` });
      avisar(ENTREGAS_ALTERADAS);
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
        Registrar Entrega
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Registrar Entrega</DialogTitle>
          <DialogDescription>
            A quantidade entregue é descontada automaticamente do estoque.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            {erro && <p className="text-sm text-destructive">{erro}</p>}

            <BuscaAluno id="entrega-aluno" alunos={alunos} aluno={aluno} onChange={setAluno} />

            {estoque.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Não há material com saldo no estoque. Registre uma remessa primeiro.
              </p>
            ) : (
              <CampoSelect
                id="entrega-material"
                label="Material (do estoque)"
                obrigatorio
                opcoes={opcoesEstoque}
                valor={estoqueId}
                onChange={setEstoqueId}
                placeholder="Selecione o material"
              />
            )}

            <div className="grid grid-cols-2 gap-3">
              <Field>
                <Label htmlFor="entrega-quantidade">
                  Quantidade<span className="text-destructive">*</span>
                </Label>
                <Input
                  id="entrega-quantidade"
                  type="number"
                  min="1"
                  max={itemEscolhido?.qtd_disponivel}
                  required
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                />
                {itemEscolhido && (
                  <FieldDescription>
                    Disponível: {itemEscolhido.qtd_disponivel}
                  </FieldDescription>
                )}
              </Field>
              <Field>
                <Label htmlFor="entrega-data">Data da entrega</Label>
                <Input
                  id="entrega-data"
                  type="date"
                  max={hojeCampoData()}
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                />
              </Field>
            </div>
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button type="submit" disabled={salvando || estoque.length === 0}>
              {salvando ? 'Registrando...' : 'Registrar'}
            </Button>
            <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
