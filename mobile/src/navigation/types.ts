export type RootStackParamList = {
  Login: { profissional?: string; oferecer?: boolean } | undefined;
  Cadastro: { profissional?: string; oferecer?: boolean } | undefined;
  Mural: undefined;
  PerfilPublico: { id: string };
  SolicitarServico: { profissional: string };
  MinhasSolicitacoes: undefined;
  PainelTrabalhador: undefined;
  MeuPerfil: undefined;
  EditarPerfil: undefined;
  OpenServicePosts: { mode: "author" | "worker" };
  ServicePostForm: { id?: string } | undefined;
  ServicePostDetails: { id: string; mode: "author" | "worker"; feedback?: "published" | "saved" };
  ConversaPedido: { pedidoId: string; meuId: string };
  AvaliarPedido: { pedidoId: string; nomeTrabalhador: string };
};
