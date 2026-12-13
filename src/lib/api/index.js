// Todas as chamadas à API, separadas por assunto nos arquivos desta pasta.
// As telas importam daqui (ex.: import { listarAlunos } from '@/lib/api'),
// sem precisar saber em qual arquivo cada função está.
export { API_URL } from "./cliente";
export * from "./sessao";
export * from "./auth";
export * from "./usuarios";
export * from "./logs";
export * from "./alunos";
export * from "./dashboard";
export * from "./remessas";
export * from "./entregas";
export * from "./emprestimos";
export * from "./notebooks";
