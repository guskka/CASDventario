import Header from '@/components/ui/header';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/app-sidebar';
import BotaoRelatorios from './components/botao-relatorios';
import EmprestimoDialog from './components/emprestimo-dialog';
import EmprestimosSection from './components/emprestimos-section';

// Página de Empréstimos de notebook (item 12 do PLAN.md), no mesmo modelo das outras.
export default function EmprestimosPage() {
  return (
    <SidebarProvider>
      <div className="flex w-full font-geist">
        <AppSidebar />
        <div className="flex flex-1 flex-col min-w-0 w-full h-full">
          <Header headerTitle={'Empréstimos'} />
          <main className="flex-1 overflow-y-hidden">
            <div className="px-6 pt-6 space-y-6 max-md:px-4 max-md:pt-4">
              <div className="flex items-center justify-between max-md:flex-col max-md:items-stretch max-md:gap-3">
                <div>
                  <h3 className="font-semibold text-xl">Empréstimos de notebook</h3>
                  <p className="text-sm line text-muted-foreground">
                    Registre empréstimos e devoluções com o checklist do notebook. O status do
                    notebook muda automaticamente.
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <BotaoRelatorios />
                  <EmprestimoDialog />
                </div>
              </div>
              <EmprestimosSection />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
