import { useState } from 'react';
import { FileArrowDownIcon } from '@phosphor-icons/react/dist/csr/FileArrowDown';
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
import { listarEmprestimos } from '@/lib/api';
import { baixarExcel, baixarPdf } from '@/lib/relatorio';
import { relatorioQuemEstaComNotebook } from '../relatorio-emprestimos';

// Botão "Relatórios" da tela Empréstimos (item 19a). Busca os empréstimos de
// novo na hora, para o arquivo sair com os dados mais recentes.
export default function BotaoRelatorios() {
  const [gerando, setGerando] = useState(false);

  async function baixar(formato) {
    setGerando(true);
    try {
      const relatorio = relatorioQuemEstaComNotebook(await listarEmprestimos());
      await (formato === 'pdf' ? baixarPdf(relatorio) : baixarExcel(relatorio));
      toast.add({
        type: 'success',
        description: `Relatório "${relatorio.titulo}" baixado em ${formato === 'pdf' ? 'PDF' : 'Excel'}.`,
      });
    } catch (err) {
      toast.add({
        type: 'error',
        description: `Não foi possível gerar o relatório: ${err.message}`,
      });
    } finally {
      setGerando(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" size="lg" disabled={gerando} />}>
        <FileArrowDownIcon />
        {gerando ? 'Gerando...' : 'Relatórios'}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Quem está com cada notebook</DropdownMenuLabel>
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
