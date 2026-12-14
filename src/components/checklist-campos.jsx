import { Field } from '@/components/ui/field';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import CampoSelect from '@/components/campo-select';
import { PARTES_CHECKLIST, rotuloEstado, temProblema } from '@/lib/checklist';

// Campos do checklist do notebook (as 10 partes + observações).
// Usado na devolução (checklist de volta), no cadastro do notebook e ao tirar
// o notebook da manutenção (estado depois do conserto).
// valores = { carcaca: 'OTIMO', tela: ... }; onChange(chave, valor).
// referencia (opcional) = valores de antes: mostra embaixo de cada parte que
// mudou como ela estava, com o texto rotuloReferencia ("Na saída", "Antes"...).
export default function ChecklistCampos({
  prefixo,
  valores,
  onChange,
  observacoes,
  onObservacoes,
  referencia,
  rotuloReferencia = 'Na saída',
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        {PARTES_CHECKLIST.map((parte) => {
          const antes = referencia?.[parte.chave];
          const mudou = antes !== undefined && antes !== valores[parte.chave];
          return (
            <div key={parte.chave} className="space-y-1">
              <CampoSelect
                id={`${prefixo}-${parte.chave}`}
                label={parte.label}
                opcoes={parte.opcoes}
                valor={valores[parte.chave]}
                onChange={(valor) => onChange(parte.chave, valor)}
              />
              {mudou && (
                <p className="text-xs text-muted-foreground">
                  {rotuloReferencia}: {rotuloEstado(antes)}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <Field>
        <Label htmlFor={`${prefixo}-observacoes`}>Observações (opcional)</Label>
        <Textarea
          id={`${prefixo}-observacoes`}
          placeholder="Ex: risco na tampa, tecla F5 falhando..."
          value={observacoes}
          onChange={(e) => onObservacoes(e.target.value)}
        />
      </Field>
    </div>
  );
}

// As 10 partes só para ver (item 32: checklist de saída do empréstimo).
// valores = { carcaca: 'OTIMO', ... } (formato do formulário). Parte com
// problema fica em vermelho, como nos detalhes do empréstimo.
export function ChecklistLeitura({ valores }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md border p-3 text-sm">
      {PARTES_CHECKLIST.map((parte) => (
        <div key={parte.chave} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{parte.label}</dt>
          <dd
            className={
              temProblema(valores[parte.chave]) ? 'font-medium text-destructive' : undefined
            }
          >
            {rotuloEstado(valores[parte.chave])}
          </dd>
        </div>
      ))}
    </dl>
  );
}
