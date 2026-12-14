import ExcluirDeVezDialog from '@/components/excluir-de-vez-dialog';
import { conferirExclusaoMaterial, deletarMaterial } from '@/lib/api';
import { avisar, MATERIAIS_ALTERADOS } from '@/lib/eventos';

// "Excluir de vez" (item C, no modelo do 16c): só para o Mestre, em tipo de
// material inativo que nunca entrou em remessa (ex.: cadastrado com erro de digitação).
export default function ExcluirTipoDialog({ material }) {
  return (
    <ExcluirDeVezDialog
      nome={`“${material.nome}”`}
      descricao={`O tipo de material “${material.nome}”`}
      aviso="O nome fica livre para um novo cadastro."
      conferir={() => conferirExclusaoMaterial(material.id_material)}
      excluir={() => deletarMaterial(material.id_material)}
      aoExcluir={() => avisar(MATERIAIS_ALTERADOS)}
    />
  );
}
