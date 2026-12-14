import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import PainelFotos from '@/components/painel-fotos';
import { urlFoto } from '@/lib/fotos';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatarDataSemHora } from '@/lib/datas';
import { PARTES_CHECKLIST, rotuloEstado, temProblema } from '@/lib/checklist';
import { situacao } from '../emprestimos-textos';

function Estado({ valor, mudou }) {
  if (valor === undefined) {
    return <span className="text-muted-foreground">—</span>;
  }
  return (
    <span className={temProblema(valor) ? 'font-medium text-destructive' : undefined}>
      {rotuloEstado(valor)}
      {mudou && <span className="ml-1 text-xs text-muted-foreground">(mudou)</span>}
    </span>
  );
}

const fotosDoPainel = (checklist) =>
  (checklist?.fotos ?? []).map((f) => ({ chave: f.id_foto_notebook, src: urlFoto(f.url_foto) }));

const STATUS_NOTEBOOK = {
  DISPONIVEL: 'Disponível',
  INDISPONIVEL: 'Indisponível (emprestado)',
  MANUTENCAO: 'Em manutenção',
  INATIVO: 'Inativo (fora de uso)',
};

// Janela aberta ao clicar num empréstimo: dados do empréstimo e o checklist
// (estado na saída e, depois da devolução, o estado na volta, lado a lado).
export default function EmprestimoDetalhesDialog({ emprestimo, onFechar }) {
  const saida = emprestimo?.checklist_saida;
  const volta = emprestimo?.checklist_devolucao;
  const sit = emprestimo ? situacao(emprestimo.situacao) : null;

  return (
    <Dialog open={Boolean(emprestimo)} onOpenChange={(aberta) => !aberta && onFechar()}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        {emprestimo && (
          <>
            <DialogHeader>
              <DialogTitle>Empréstimo nº {emprestimo.id_emprestimo_notebook}</DialogTitle>
              <DialogDescription>{emprestimo.descricao}</DialogDescription>
            </DialogHeader>

            <dl className="grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
              <dt className="text-muted-foreground">Aluno</dt>
              <dd>
                {emprestimo.aluno} (RM {emprestimo.rm_aluno})
              </dd>
              <dt className="text-muted-foreground">Notebook</dt>
              <dd>
                nº {emprestimo.id_notebook} · {emprestimo.notebook}
              </dd>
              <dt className="text-muted-foreground">Emprestado em</dt>
              <dd>{new Date(emprestimo.data_entrega).toLocaleString('pt-BR')}</dd>
              <dt className="text-muted-foreground">Devolver até</dt>
              <dd>{formatarDataSemHora(emprestimo.previsao_devolucao)}</dd>
              {emprestimo.data_devolucao && (
                <>
                  <dt className="text-muted-foreground">Devolvido em</dt>
                  <dd>{new Date(emprestimo.data_devolucao).toLocaleString('pt-BR')}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Situação</dt>
              <dd>
                <Badge variant={sit.variant}>{sit.label}</Badge>
              </dd>
              <dt className="text-muted-foreground">Registrado por</dt>
              <dd>{emprestimo.registrado_por}</dd>
              <dt className="text-muted-foreground">Notebook agora</dt>
              <dd>{STATUS_NOTEBOOK[emprestimo.status_notebook] ?? emprestimo.status_notebook}</dd>
            </dl>

            {/* whitespace-normal: no celular (item 40) o texto quebra em vez de alargar a janela */}
            <div className="rounded-md border">
              <Table>
                <TableHeader className="bg-card">
                  <TableRow>
                    <TableHead className="font-bold whitespace-normal">Parte</TableHead>
                    <TableHead className="font-bold whitespace-normal">Na saída</TableHead>
                    {volta && (
                      <TableHead className="font-bold whitespace-normal">Na devolução</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PARTES_CHECKLIST.map((parte) => (
                    <TableRow key={parte.chave}>
                      <TableCell className="font-medium whitespace-normal">{parte.label}</TableCell>
                      <TableCell className="whitespace-normal">
                        <Estado valor={saida?.[parte.coluna]} />
                      </TableCell>
                      {volta && (
                        <TableCell className="whitespace-normal">
                          <Estado
                            valor={volta[parte.coluna]}
                            mudou={volta[parte.coluna] !== saida?.[parte.coluna]}
                          />
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {saida?.observacoes && (
              <p className="text-sm">
                <span className="text-muted-foreground">Observações na saída: </span>
                {saida.observacoes}
              </p>
            )}
            {volta?.observacoes && (
              <p className="text-sm">
                <span className="text-muted-foreground">Observações na devolução: </span>
                {volta.observacoes}
              </p>
            )}

            {/* Fotos (item 25): saída e volta lado a lado, para comparar */}
            {(saida?.fotos?.length > 0 || volta?.fotos?.length > 0) && (
              <div className="grid gap-4 sm:grid-cols-2">
                <PainelFotos titulo="Fotos na saída" fotos={fotosDoPainel(saida)} />
                {volta && <PainelFotos titulo="Fotos na devolução" fotos={fotosDoPainel(volta)} />}
              </div>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
