import { useSearchParams } from 'react-router-dom';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import EstoqueSection from './estoque-section';
import TiposMaterialSection from './tipos-material-section';

// Item C: o Estoque tem duas abas, como a tela Administradores.
// /estoque?aba=tipos abre direto na aba "Tipos de material".
export default function EstoqueTabs() {
  const [params] = useSearchParams();
  const abaInicial = params.get('aba') === 'tipos' ? 'tipos' : 'estoque';

  return (
    <Tabs defaultValue={abaInicial}>
      <TabsList variant="line">
        <TabsTrigger value="estoque">Estoque</TabsTrigger>
        <TabsTrigger value="tipos">Tipos de material</TabsTrigger>
      </TabsList>
      <TabsContent value="estoque">
        <EstoqueSection />
      </TabsContent>
      <TabsContent value="tipos">
        <TiposMaterialSection />
      </TabsContent>
    </Tabs>
  );
}
