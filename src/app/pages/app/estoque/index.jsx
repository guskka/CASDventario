import { Link } from 'react-router-dom';

import Header from '@/components/ui/header';
import { SidebarProvider } from '@/components/ui/sidebar';
import { AppSidebar } from '@/components/app-sidebar';
import { buttonVariants } from '@/components/ui/button';
import EstoqueTabs from './components/estoque-tabs';

// Página Estoque (item 10 do PLAN.md): quanto há de cada livro ou kit.
// Antigo item "Livros" do menu (decisão D9). Item C: aba "Tipos de material".
export default function EstoquePage() {
  return (
    <SidebarProvider>
      <div className="flex w-full font-geist">
        <AppSidebar />
        <div className="flex flex-1 flex-col min-w-0 w-full h-full">
          <Header headerTitle={'Estoque'} />
          <main className="flex-1 overflow-y-hidden">
            <div className="px-6 pt-6 space-y-3 max-md:px-4 max-md:pt-4">
              <div className="flex items-center justify-between max-md:flex-col max-md:items-stretch max-md:gap-3">
                <div>
                  <h3 className="font-semibold text-xl">Estoque de livros e kits</h3>
                  <p className="text-sm line text-muted-foreground">
                    Quanto chegou, quanto já foi entregue e quanto ainda há de cada material,
                    somando todas as remessas. Na aba Tipos de material, renomeie ou inative os
                    tipos.
                  </p>
                </div>
                <Link
                  to="/remessas"
                  className={buttonVariants({ variant: 'secondary', size: 'lg' })}
                >
                  Ver remessas
                </Link>
              </div>
              <EstoqueTabs />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
