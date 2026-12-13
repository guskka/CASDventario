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
import CampoSelect from '@/components/campo-select';
import { toast } from '@/components/ui/toast';
import { atualizarMaterial, cadastrarMaterial } from '@/lib/api';
import { avisar, MATERIAIS_ALTERADOS } from '@/lib/eventos';
import { ORIGENS } from '@/lib/remessas-textos';

// Item C: janela de cadastrar (sem "material") ou editar (com "material") um
// tipo de material. Mesmo modelo das janelas de Alunos e Administradores.
// A origem só muda se o tipo nunca entrou em remessa (a API confere de novo).
// Inativar e reativar são pelo botão da lista.
export default function TipoMaterialDialog({ material }) {
  const editando = Boolean(material);

  const [aberta, setAberta] = useState(false);
  const [nome, setNome] = useState('');
  const [origem, setOrigem] = useState(null);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Toda vez que a janela abre, começa vazia (cadastro) ou com os dados do tipo (edição).
  function abrirOuFechar(abrir) {
    if (abrir) {
      setNome(material?.nome ?? '');
      setOrigem(material?.origem ?? null);
      setErro('');
    }
    setAberta(abrir);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErro('');
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome do tipo de material.');
      return;
    }
    if (!origem) {
      setErro('Escolha a origem.');
      return;
    }

    // Na edição, só vai o que mudou. Sem mudança, só fecha.
    const mudancas = {};
    if (editando) {
      if (nomeLimpo !== material.nome) mudancas.nome = nomeLimpo;
      if (origem !== material.origem) mudancas.origem = origem;
      if (!Object.keys(mudancas).length) {
        setAberta(false);
        return;
      }
    }

    setSalvando(true);
    try {
      if (editando) {
        await atualizarMaterial(material.id_material, mudancas);
      } else {
        await cadastrarMaterial(nomeLimpo, origem);
      }
      toast.add({
        type: 'success',
        description: editando
          ? `Tipo de material “${nomeLimpo}” salvo.`
          : `Tipo de material “${nomeLimpo}” cadastrado.`,
      });
      avisar(MATERIAIS_ALTERADOS);
      setAberta(false);
    } catch (err) {
      setErro(err.message);
    } finally {
      setSalvando(false);
    }
  }

  const remessas = material?.qtd_remessas ?? 0;
  const origemTravada = editando && remessas > 0;

  return (
    <Dialog open={aberta} onOpenChange={abrirOuFechar}>
      {editando ? (
        <DialogTrigger
          render={<Button variant="ghost" size="icon" aria-label={`Editar ${material.nome}`} />}
        >
          <PencilSimpleIcon />
        </DialogTrigger>
      ) : (
        <DialogTrigger render={<Button variant="secondary" />}>
          <PlusIcon />
          Novo tipo
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {editando ? 'Editar tipo de material' : 'Novo tipo de material'}
          </DialogTitle>
          <DialogDescription>
            {editando
              ? 'O nome novo aparece no Estoque, nas Entregas, nas remessas e nos relatórios. Os Logs antigos continuam com o nome de antes.'
              : 'O tipo novo aparece na hora de registrar uma remessa da mesma origem.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit}>
          <FieldGroup>
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            <Field>
              <Label htmlFor="tipo-material-nome">
                Nome<span className="text-destructive">*</span>
              </Label>
              <Input
                id="tipo-material-nome"
                required
                maxLength={80}
                placeholder="Ex: Kit Poliedro, Matemática"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
              />
            </Field>
            <div className="space-y-2">
              <CampoSelect
                id="tipo-material-origem"
                label="Origem"
                obrigatorio
                opcoes={ORIGENS}
                valor={origem}
                onChange={setOrigem}
                placeholder="Selecione"
                disabled={origemTravada}
              />
              <FieldDescription>
                {origemTravada
                  ? `A origem não muda porque este tipo já foi usado em ${remessas} ${remessas === 1 ? 'remessa' : 'remessas'}. Se estiver errada, inative este tipo e cadastre outro.`
                  : 'Numa remessa só entram os tipos da mesma origem dela.'}
              </FieldDescription>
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
