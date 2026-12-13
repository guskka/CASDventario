import { useEffect, useState } from 'react';
import { FilePdfIcon } from '@phosphor-icons/react/dist/csr/FilePdf';
import { FileXlsIcon } from '@phosphor-icons/react/dist/csr/FileXls';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/toast';
import BotaoDirecaoOrdem from '@/components/botao-direcao-ordem';
import CampoBuscaSugestoes from '@/components/campo-busca-sugestoes';
import CampoSelect from '@/components/campo-select';
import { baixarExcel, baixarPdf } from '@/lib/relatorio';
import {
  colunasDaJanela,
  colunasDoFormato,
  colunasRetiradas,
  escolhasIniciais,
  filtrosDoRelatorio,
  linhasDoRelatorio,
  problemaNasEscolhas,
  semColunas,
  semFiltros,
  sugestoesDaBusca,
  textoDaOrdem,
} from '@/lib/relatorio-escolhas';

// Item 18c: janela "Gerar relatório", aberta pelo menu Exportar das listas.
// A pessoa escolhe o formato (PDF ou Excel), os filtros (vários valores de uma
// vez), a busca (com sugestões enquanto digita), um período, a ordem e as
// colunas do formato escolhido. Começa em PDF, com os filtros da tela.
// As regras ficam em lib/relatorio-escolhas.js (lá está o formato de "janela").
// A janela é montada de novo a cada abertura (key no BotaoExportar).

const FORMATOS = [
  { label: 'PDF', value: 'pdf' },
  { label: 'Excel', value: 'excel' },
];

function Secao({ titulo, children }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{titulo}</legend>
      {children}
    </fieldset>
  );
}

function Caixinha({ marcado, desabilitado, onChange, children }) {
  return (
    <label className="flex items-center gap-2 text-sm has-data-disabled:opacity-70">
      <Checkbox checked={marcado} disabled={desabilitado} onCheckedChange={onChange} />
      <span>{children}</span>
    </label>
  );
}

export default function GerarRelatorioDialog({ janela, aberta, onOpenChange }) {
  // a janela como estava ao abrir: as colunas são lidas uma vez só
  const [janelaAoAbrir] = useState(janela);
  const [escolhas, setEscolhas] = useState(() => escolhasIniciais(janela));
  const [colunas, setColunas] = useState(null); // null = carregando
  const [tituloPadrao, setTituloPadrao] = useState('');
  const [erro, setErro] = useState('');
  const [gerando, setGerando] = useState(false);

  // As colunas que o relatório tem (algumas dependem de dados da API, como
  // os materiais do ano na lista de alunos).
  useEffect(() => {
    let valendo = true;
    Promise.resolve(janelaAoAbrir.montar([], { filtros: [], ordem: null }))
      .then((relatorio) => {
        if (!valendo) return;
        const lista = colunasDaJanela(relatorio);
        setColunas(lista);
        setTituloPadrao(relatorio.titulo);
        setEscolhas((atual) => ({ ...atual, colunas: lista.map((c) => c.titulo) }));
      })
      .catch((err) => valendo && setErro(`Não foi possível preparar a janela: ${err.message}`));
    return () => {
      valendo = false;
    };
  }, [janelaAoAbrir]);

  const mudar = (parte) => setEscolhas((atual) => ({ ...atual, ...parte }));
  const alternarFiltro = (id, valor, marcado) =>
    setEscolhas((atual) => {
      const marcados = atual.filtros[id].filter((v) => v !== valor);
      return {
        ...atual,
        filtros: { ...atual.filtros, [id]: marcado ? [...marcados, valor] : marcados },
      };
    });
  const alternarColuna = (titulo, marcado) =>
    setEscolhas((atual) => ({
      ...atual,
      colunas: marcado ? [...atual.colunas, titulo] : atual.colunas.filter((t) => t !== titulo),
    }));

  const problema = problemaNasEscolhas(janela, escolhas);
  const resultado = problema ? null : linhasDoRelatorio(janela, escolhas);
  const pdf = escolhas.formato === 'pdf';
  const nomeFormato = pdf ? 'PDF' : 'Excel';
  const colunasDaVez = colunasDoFormato(colunas ?? [], escolhas.formato);
  const colunasFora = colunasRetiradas(colunas ?? [], escolhas);

  async function baixar() {
    setErro('');
    setGerando(true);
    try {
      const ordem = textoDaOrdem(janela, escolhas.ordem);
      const base = await janela.montar(resultado.linhas, {
        filtros: filtrosDoRelatorio(janela, escolhas, colunasFora),
        ordem,
        mostrarInativos: resultado.mostrarInativos,
        inativosEscondidos: resultado.inativosEscondidos,
      });
      const relatorio = {
        ...semColunas(base, colunasFora),
        titulo: escolhas.titulo.trim() || base.titulo,
        descricao: `Relatório gerado na tela ${janela.tela}, com os filtros escolhidos${ordem ? ` (ordem: ${ordem})` : ''}.`,
      };
      await (pdf ? baixarPdf(relatorio) : baixarExcel(relatorio));
      toast.add({
        type: 'success',
        description: `"${relatorio.titulo}" baixado em ${nomeFormato}.`,
      });
    } catch (err) {
      setErro(`Não foi possível gerar o relatório: ${err.message}`);
    } finally {
      setGerando(false);
    }
  }

  const quantidade = resultado?.linhas.length ?? 0;
  const pronto = colunas && !problema && !gerando;
  const periodoAtual = janela.periodo?.find((p) => p.value === escolhas.periodo.data);

  return (
    <Dialog open={aberta} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Gerar relatório</DialogTitle>
          <DialogDescription>
            Escolha o que entra no relatório da tela {janela.tela}. A janela começa com os filtros
            da tela.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-[11rem_1fr]">
            <CampoSelect
              id="relatorio-formato"
              label="Formato do arquivo"
              opcoes={FORMATOS}
              valor={escolhas.formato}
              onChange={(formato) => formato && mudar({ formato })}
            />
            <div className="space-y-2">
              <Label htmlFor="relatorio-titulo">Título do relatório</Label>
              <Input
                id="relatorio-titulo"
                maxLength={80}
                placeholder={tituloPadrao}
                value={escolhas.titulo}
                onChange={(e) => mudar({ titulo: e.target.value })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">Filtros</h3>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEscolhas(semFiltros(janela, escolhas))}
            >
              Limpar filtros
            </Button>
          </div>

          {janela.filtros.map((f) => (
            <Secao key={f.id} titulo={f.rotulo}>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {f.opcoes.map((o) => (
                  <Caixinha
                    key={o.value}
                    marcado={escolhas.filtros[f.id].includes(o.value)}
                    onChange={(marcado) => alternarFiltro(f.id, o.value, marcado)}
                  >
                    {o.label}
                  </Caixinha>
                ))}
              </div>
            </Secao>
          ))}

          {janela.busca && (
            <CampoBuscaSugestoes
              id="relatorio-busca"
              label="Busca"
              placeholder={`Buscar por ${janela.busca.dica}...`}
              valor={escolhas.busca}
              onChange={(busca) => mudar({ busca })}
              sugestoes={sugestoesDaBusca(janela, escolhas)}
            />
          )}

          {janela.periodo && (
            <Secao titulo="Período">
              <div className="grid gap-3 sm:grid-cols-3">
                {janela.periodo.length > 1 ? (
                  <CampoSelect
                    id="relatorio-periodo-data"
                    label="Data"
                    opcoes={janela.periodo}
                    valor={escolhas.periodo.data}
                    onChange={(data) => mudar({ periodo: { ...escolhas.periodo, data } })}
                  />
                ) : (
                  <p className="self-end pb-2 text-sm text-muted-foreground">
                    {periodoAtual?.label}
                  </p>
                )}
                <div className="space-y-2">
                  <Label htmlFor="relatorio-periodo-de">De</Label>
                  <Input
                    id="relatorio-periodo-de"
                    type="date"
                    value={escolhas.periodo.de}
                    onChange={(e) =>
                      mudar({ periodo: { ...escolhas.periodo, de: e.target.value } })
                    }
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="relatorio-periodo-ate">Até</Label>
                  <Input
                    id="relatorio-periodo-ate"
                    type="date"
                    value={escolhas.periodo.ate}
                    onChange={(e) =>
                      mudar({ periodo: { ...escolhas.periodo, ate: e.target.value } })
                    }
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Deixe em branco para não filtrar por data. Quem não tem a data escolhida (ex.:
                empréstimo ainda não devolvido) fica de fora quando há período.
              </p>
            </Secao>
          )}

          <div className="flex items-end gap-2">
            <div className="min-w-56">
              <CampoSelect
                id="relatorio-ordem"
                label="Ordenar por"
                opcoes={janela.ordens}
                valor={escolhas.ordem.id}
                onChange={(id) => id && mudar({ ordem: { ...escolhas.ordem, id } })}
              />
            </div>
            <BotaoDirecaoOrdem
              desc={escolhas.ordem.desc}
              onToggle={() => mudar({ ordem: { ...escolhas.ordem, desc: !escolhas.ordem.desc } })}
            />
          </div>

          <Secao titulo={`Colunas do ${nomeFormato}`}>
            {!colunas && !erro && (
              <p className="text-sm text-muted-foreground">Carregando as colunas...</p>
            )}
            {colunas && (
              <>
                <div className="grid gap-x-5 gap-y-2 sm:grid-cols-2">
                  {colunasDaVez.map((c) => (
                    <Caixinha
                      key={c.titulo}
                      marcado={c.fixa || escolhas.colunas.includes(c.titulo)}
                      desabilitado={c.fixa}
                      onChange={(marcado) => alternarColuna(c.titulo, marcado)}
                    >
                      {c.titulo}
                      {c.fixa && <span className="text-muted-foreground"> (sempre entra)</span>}
                    </Caixinha>
                  ))}
                </div>
                {colunasFora.length > 0 && (
                  <Button
                    variant="link"
                    size="sm"
                    className="px-0"
                    onClick={() => mudar({ colunas: colunas.map((c) => c.titulo) })}
                  >
                    Marcar todas as colunas
                  </Button>
                )}
                <p className="text-xs text-muted-foreground">
                  {pdf
                    ? 'Os cartões do resumo que usam uma coluna retirada também saem do arquivo.'
                    : 'Os cartões, as tabelas e os gráficos da aba Resumo que usam uma coluna retirada também saem do arquivo.'}
                </p>
              </>
            )}
          </Secao>
        </div>

        {/* fixo no fim da janela: a contagem e os botões ficam sempre à vista */}
        <div className="sticky -bottom-4 -mx-4 -mb-4 rounded-b-xl bg-popover">
          <div className="space-y-1 border-t px-4 pt-3">
            {problema && <p className="text-sm text-destructive">{problema}</p>}
            {erro && <p className="text-sm text-destructive">{erro}</p>}
            {!problema && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {quantidade === 0
                  ? 'Nenhuma linha com essas escolhas: o arquivo sai vazio.'
                  : `${quantidade} ${quantidade === 1 ? 'linha vai' : 'linhas vão'} para o relatório.`}
              </p>
            )}
          </div>
          <DialogFooter className="mx-0 mb-0">
            <DialogClose render={<Button variant="outline">Fechar</Button>} />
            <Button disabled={!pronto} onClick={baixar}>
              {pdf ? <FilePdfIcon /> : <FileXlsIcon />}
              {gerando ? 'Gerando...' : `Baixar em ${nomeFormato}`}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
