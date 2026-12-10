import { useState } from 'react';
import { ExportIcon } from '@phosphor-icons/react/dist/csr/Export';
import { FilePdfIcon } from '@phosphor-icons/react/dist/csr/FilePdf';
import { FileXlsIcon } from '@phosphor-icons/react/dist/csr/FileXls';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from '@/components/ui/toast';
import { baixarExcel, baixarPdf } from '@/lib/relatorio';

// Botão "Exportar" das listas (item 18a): baixa em PDF ou Excel o que está na
// tela, com a busca, os filtros e a ordem, de todas as páginas.
// montarRelatorio(): devolve a descrição do relatório (ver lib/relatorio.js),
// ou uma Promise dela, quando precisa buscar mais dados (item 18b).
// Também é o botão "Relatório" da tela Entregas (item 19b), com outro texto.
export default function BotaoExportar({
  montarRelatorio,
  rotulo = 'Exportar',
  tituloMenu = 'A lista como está na tela',
  Icone = ExportIcon,
  desabilitado = false,
}) {
  const [gerando, setGerando] = useState(false);

  async function baixar(formato) {
    setGerando(true);
    try {
      const relatorio = await montarRelatorio();
      await (formato === 'pdf' ? baixarPdf(relatorio) : baixarExcel(relatorio));
      toast.add({
        type: 'success',
        description: `"${relatorio.titulo}" baixado em ${formato === 'pdf' ? 'PDF' : 'Excel'}.`,
      });
    } catch (err) {
      toast.add({ type: 'error', description: `Não foi possível exportar: ${err.message}` });
    } finally {
      setGerando(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" disabled={gerando || desabilitado} />}>
        <Icone />
        {gerando ? 'Gerando...' : rotulo}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{tituloMenu}</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => baixar('pdf')}>
            <FilePdfIcon />
            Baixar em PDF
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => baixar('excel')}>
            <FileXlsIcon />
            Baixar em Excel
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
