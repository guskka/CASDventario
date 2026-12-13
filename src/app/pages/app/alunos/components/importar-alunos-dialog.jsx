import { useRef, useState } from 'react';
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple';
import { FileArrowUpIcon } from '@phosphor-icons/react/dist/csr/FileArrowUp';
import { MicrosoftExcelLogoIcon } from '@phosphor-icons/react/dist/csr/MicrosoftExcelLogo';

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
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from '@/components/ui/toast';
import { importarAlunos, previaImportacaoAlunos } from '@/lib/api';
import { avisar, ALUNOS_ALTERADOS } from '@/lib/eventos';
import {
  baixarModeloAlunos,
  baixarPlanilhaParaCorrigir,
  lerPlanilhaAlunos,
} from '@/lib/planilha-alunos';
import { CURSOS, STATUS_ALUNO, VARIANTE_STATUS, rotulo } from '@/lib/alunos-textos';

function plural(n, um, varios) {
  return `${n} ${n === 1 ? um : varios}`;
}

// Tabelinha da prévia: textos podem quebrar linha (nada fica escondido).
function TabelaPrevia({ colunas, linhas, vazio }) {
  if (linhas.length === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">{vazio}</p>;
  }
  return (
    <div className="max-h-72 overflow-auto rounded-md border">
      <Table>
        <TableHeader className="sticky top-0 bg-card">
          <TableRow>
            {colunas.map((c) => (
              <TableHead key={c.titulo} className={`font-bold ${c.classe ?? ''}`}>
                {c.titulo}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {linhas.map((linha) => (
            <TableRow key={linha.linha}>
              {colunas.map((c) => (
                <TableCell
                  key={c.titulo}
                  className={`align-top whitespace-normal ${c.classe ?? 'break-words'}`}
                >
                  {c.valor(linha)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const COLUNA_LINHA = {
  titulo: 'Linha',
  classe: 'w-16 text-muted-foreground',
  valor: (l) => l.linha,
};

// Como cada campo de um aluno já cadastrado aparece na lista "o que muda".
const NOME_DO_CAMPO = { nome_completo: 'Nome', email: 'Email', curso: 'Curso', turma: 'Turma' };
function valorDoCampo(campo, valor) {
  if (campo === 'curso') return rotulo(CURSOS, valor);
  if (campo === 'turma') return valor ?? 'Sem turma';
  return valor;
}

// Texto do botão principal, conforme o que vai acontecer.
function textoDoBotao(novos, atualizar) {
  if (novos && atualizar) return `Importar ${novos} e atualizar ${atualizar}`;
  if (atualizar) return `Atualizar ${plural(atualizar, 'aluno', 'alunos')}`;
  return `Importar ${plural(novos, 'aluno', 'alunos')}`;
}

// "Importar planilha" (itens 17a, 17b e 29): escolher o arquivo, ver a prévia e
// confirmar. Na prévia, os alunos já cadastrados mostram o que mudaria, e só
// são atualizados os que forem marcados. Nada é salvo antes do clique no botão
// principal; a API confere tudo de novo. Tudo ou nada: com qualquer linha com
// problema, o botão fica desligado e nada é salvo.
export default function ImportarAlunosDialog() {
  const entrada = useRef(null);
  const [aberta, setAberta] = useState(false);
  const [arquivo, setArquivo] = useState('');
  const [linhas, setLinhas] = useState(null);
  const [previa, setPrevia] = useState(null);
  const [aba, setAba] = useState('novos');
  const [erro, setErro] = useState('');
  const [lendo, setLendo] = useState(false);
  const [importando, setImportando] = useState(false);
  const [baixando, setBaixando] = useState(false);
  // RMs dos alunos já cadastrados marcados para atualizar
  const [atualizar, setAtualizar] = useState(() => new Set());

  function recomecar() {
    setArquivo('');
    setLinhas(null);
    setPrevia(null);
    setErro('');
    setAtualizar(new Set());
  }

  function abrirOuFechar(abrir) {
    if (abrir) recomecar();
    setAberta(abrir);
  }

  // Itens 17c e 29: a planilha inteira num .xlsx, com as linhas com problema
  // primeiro e o que corrigir, para enviar de novo.
  async function baixarParaCorrigir() {
    try {
      await baixarPlanilhaParaCorrigir(linhas, problemas, arquivo);
    } catch {
      toast.add({ type: 'error', description: 'Não foi possível gerar a planilha para corrigir.' });
    }
  }

  async function baixarModelo() {
    setBaixando(true);
    try {
      await baixarModeloAlunos();
    } catch {
      toast.add({ type: 'error', description: 'Não foi possível gerar o modelo.' });
    } finally {
      setBaixando(false);
    }
  }

  async function escolherArquivo(event) {
    const escolhido = event.target.files?.[0];
    // Limpa o campo: assim dá para escolher o MESMO arquivo de novo depois de corrigi-lo.
    event.target.value = '';
    if (!escolhido) return;

    recomecar();
    setArquivo(escolhido.name);
    setLendo(true);
    try {
      const lido = await lerPlanilhaAlunos(escolhido);
      if (lido.erro) {
        setErro(lido.erro);
        return;
      }
      const resultado = await previaImportacaoAlunos(lido.linhas);
      setLinhas(lido.linhas);
      setPrevia(resultado);
      // Abre na aba que pede atenção primeiro.
      const comMudanca = resultado.existentes.some((e) => e.mudancas.length);
      setAba(
        resultado.problemas.length
          ? 'problemas'
          : resultado.novos.length || !comMudanca
            ? 'novos'
            : 'existentes',
      );
    } catch (err) {
      setErro(err.message);
    } finally {
      setLendo(false);
    }
  }

  async function importar() {
    setErro('');
    setImportando(true);
    try {
      const resultado = await importarAlunos(linhas, [...atualizar]);
      const partes = [];
      if (resultado.importados)
        partes.push(plural(resultado.importados, 'aluno importado', 'alunos importados'));
      if (resultado.atualizados)
        partes.push(plural(resultado.atualizados, 'aluno atualizado', 'alunos atualizados'));
      toast.add({ type: 'success', description: `${partes.join(' e ')}.` });
      avisar(ALUNOS_ALTERADOS);
      setAberta(false);
    } catch (err) {
      setErro(err.message);
    } finally {
      setImportando(false);
    }
  }

  const novos = previa?.novos ?? [];
  const problemas = previa?.problemas ?? [];
  const existentes = previa?.existentes ?? [];
  const comMudanca = existentes.filter((e) => e.mudancas.length);
  const todosMarcados = comMudanca.length > 0 && comMudanca.every((e) => atualizar.has(e.rm));
  const algumMarcado = comMudanca.some((e) => atualizar.has(e.rm));

  function marcar(rm, marcado) {
    setAtualizar((atual) => {
      const novo = new Set(atual);
      if (marcado) novo.add(rm);
      else novo.delete(rm);
      return novo;
    });
  }
  function marcarTodos(marcado) {
    setAtualizar(marcado ? new Set(comMudanca.map((e) => e.rm)) : new Set());
  }

  return (
    <Dialog open={aberta} onOpenChange={abrirOuFechar}>
      <DialogTrigger render={<Button variant="outline" size="lg" />}>
        <FileArrowUpIcon />
        Importar planilha
      </DialogTrigger>
      <DialogContent className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Importar alunos por planilha</DialogTitle>
          <DialogDescription>
            Aceita Excel (.xlsx) ou .csv. Antes de salvar, você vê quem será cadastrado e o que
            precisa ser corrigido. Os alunos novos entram como Ativos.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={entrada}
          type="file"
          accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={escolherArquivo}
        />

        {!previa && (
          <ol className="space-y-3 text-sm">
            <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
              <span>
                <strong>1.</strong> Baixe o modelo (colunas RM, Nome completo, Email, Curso e
                Turma). O email pode ficar vazio: ele é montado sozinho.
              </span>
              <Button variant="outline" onClick={baixarModelo} disabled={baixando}>
                <DownloadSimpleIcon />
                {baixando ? 'Gerando...' : 'Baixar modelo'}
              </Button>
            </li>
            <li className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3">
              <span>
                <strong>2.</strong> Preencha e escolha o arquivo. Se alguma linha tiver problema,
                nada é salvo: a prévia mostra a linha e o campo para corrigir.
              </span>
              <Button onClick={() => entrada.current?.click()} disabled={lendo}>
                <MicrosoftExcelLogoIcon />
                {lendo ? 'Lendo a planilha...' : 'Escolher arquivo'}
              </Button>
            </li>
          </ol>
        )}

        {previa && (
          // min-w-0: sem isso, as abas e tabelas alargariam a janela no celular
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate text-muted-foreground">
                Arquivo: <span className="text-foreground">{arquivo}</span>
              </span>
              <Button
                variant="link"
                className="h-auto p-0"
                onClick={() => entrada.current?.click()}
                disabled={lendo || importando}
              >
                {lendo ? 'Lendo a planilha...' : 'Escolher outro arquivo'}
              </Button>
            </div>

            <Tabs value={aba} onValueChange={setAba}>
              {/* em tela estreita, as abas quebram em duas linhas */}
              {/* "Com problema" e "Já cadastrados" só aparecem quando têm alguma linha (item 27) */}
              <TabsList
                variant="line"
                className="flex-wrap justify-start gap-y-2 group-data-horizontal/tabs:h-auto"
              >
                <TabsTrigger value="novos">Novos ({novos.length})</TabsTrigger>
                {problemas.length > 0 && (
                  <TabsTrigger value="problemas">Com problema ({problemas.length})</TabsTrigger>
                )}
                {existentes.length > 0 && (
                  <TabsTrigger value="existentes">Já cadastrados ({existentes.length})</TabsTrigger>
                )}
              </TabsList>
              <TabsContent value="novos">
                <p className="mb-2 text-sm text-muted-foreground">Serão cadastrados como Ativos.</p>
                <TabelaPrevia
                  vazio="Nenhum aluno novo nesta planilha."
                  linhas={novos}
                  colunas={[
                    COLUNA_LINHA,
                    { titulo: 'RM', classe: 'w-24', valor: (l) => l.rm_aluno },
                    { titulo: 'Nome', valor: (l) => l.nome_completo },
                    {
                      titulo: 'Email',
                      // email longo quebra linha em qualquer ponto, para a tabela caber
                      classe: '[overflow-wrap:anywhere]',
                      valor: (l) => (
                        <>
                          {l.email}
                          {l.email_montado && (
                            <span className="block text-xs text-muted-foreground">
                              montado pelo padrão
                            </span>
                          )}
                        </>
                      ),
                    },
                    { titulo: 'Curso', classe: 'w-32', valor: (l) => rotulo(CURSOS, l.curso) },
                    { titulo: 'Turma', classe: 'w-20', valor: (l) => l.turma ?? '—' },
                  ]}
                />
              </TabsContent>
              <TabsContent value="problemas">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">
                    Nada é salvo enquanto houver linha com problema. Corrija e envie o arquivo
                    inteiro de novo.
                  </p>
                  <Button variant="outline" size="sm" onClick={baixarParaCorrigir}>
                    <DownloadSimpleIcon />
                    Baixar planilha para corrigir
                  </Button>
                </div>
                <TabelaPrevia
                  vazio="Nenhuma linha com problema."
                  linhas={problemas}
                  colunas={[
                    COLUNA_LINHA,
                    { titulo: 'RM', classe: 'w-24', valor: (l) => l.rm || '—' },
                    {
                      titulo: 'Nome',
                      valor: (l) => (
                        <>
                          {l.nome || '—'}
                          {l.ja_cadastrado && (
                            <span className="block text-xs text-muted-foreground">
                              já cadastrado
                            </span>
                          )}
                        </>
                      ),
                    },
                    {
                      // Um erro por linha: o campo (coluna da planilha) e o que corrigir.
                      titulo: 'O que corrigir',
                      classe: '[overflow-wrap:anywhere]',
                      valor: (l) => (
                        <ul className="space-y-0.5">
                          {l.erros.map((e) => (
                            <li key={`${e.campo}-${e.mensagem}`}>
                              <strong className="font-medium">{e.campo}:</strong>{' '}
                              <span className="text-destructive">{e.mensagem}</span>
                            </li>
                          ))}
                        </ul>
                      ),
                    },
                  ]}
                />
              </TabsContent>
              <TabsContent value="existentes">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">
                    Marque quem deve receber os dados da planilha. Célula vazia não muda nada, e o
                    status (ativo ou inativo) continua o mesmo.
                  </p>
                  {comMudanca.length > 0 && (
                    <label className="flex shrink-0 items-center gap-2 text-sm font-medium">
                      <Checkbox
                        checked={todosMarcados}
                        indeterminate={algumMarcado && !todosMarcados}
                        onCheckedChange={marcarTodos}
                      />
                      Marcar todos ({comMudanca.length})
                    </label>
                  )}
                </div>
                <TabelaPrevia
                  vazio="Nenhum aluno desta planilha já estava cadastrado."
                  linhas={existentes}
                  colunas={[
                    {
                      titulo: 'Atualizar',
                      classe: 'w-20',
                      valor: (l) =>
                        l.mudancas.length ? (
                          <Checkbox
                            checked={atualizar.has(l.rm)}
                            onCheckedChange={(marcado) => marcar(l.rm, marcado)}
                            aria-label={`Atualizar ${l.nome_cadastrado}`}
                          />
                        ) : null,
                    },
                    COLUNA_LINHA,
                    { titulo: 'RM', classe: 'w-24', valor: (l) => l.rm },
                    {
                      titulo: 'Nome no sistema',
                      valor: (l) => (
                        <>
                          {l.nome_cadastrado}
                          {l.status_cadastrado !== 'ATIVO' && (
                            <Badge variant={VARIANTE_STATUS[l.status_cadastrado]} className="ml-2">
                              {rotulo(STATUS_ALUNO, l.status_cadastrado)}
                            </Badge>
                          )}
                        </>
                      ),
                    },
                    {
                      titulo: 'O que muda',
                      classe: '[overflow-wrap:anywhere]',
                      valor: (l) =>
                        l.mudancas.length ? (
                          <ul className="space-y-0.5">
                            {l.mudancas.map((m) => (
                              <li key={m.campo}>
                                <span className="text-muted-foreground">
                                  {NOME_DO_CAMPO[m.campo]}:
                                </span>{' '}
                                {valorDoCampo(m.campo, m.antes)} →{' '}
                                <strong className="font-medium">
                                  {valorDoCampo(m.campo, m.depois)}
                                </strong>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-muted-foreground">Sem mudanças</span>
                        ),
                    },
                  ]}
                />
              </TabsContent>
            </Tabs>
          </div>
        )}

        {erro && (
          <p
            role="alert"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {erro}
          </p>
        )}

        {problemas.length > 0 && (
          <p
            id="importar-bloqueado"
            className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {problemas.length === 1
              ? '1 linha tem problema'
              : `${problemas.length} linhas têm problema`}
            : nada será salvo até corrigir. Veja a aba “Com problema”.
          </p>
        )}

        <DialogFooter>
          <DialogClose render={<Button variant="outline">Cancelar</Button>} />
          {previa && (
            <Button
              onClick={importar}
              disabled={
                importando ||
                lendo ||
                problemas.length > 0 ||
                (novos.length === 0 && atualizar.size === 0)
              }
              aria-describedby={problemas.length > 0 ? 'importar-bloqueado' : undefined}
            >
              {importando ? 'Salvando...' : textoDoBotao(novos.length, atualizar.size)}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
