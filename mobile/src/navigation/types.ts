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
  ConversaPedido: { pedidoId: string; meuId: string };
  AvaliarPedido: { pedidoId: string; nomeTrabalhador: string };
};
