export type RootStackParamList = {
  Login: { profissional?: string } | undefined;
  Cadastro: { profissional?: string; oferecer?: boolean } | undefined;
  Mural: undefined;
  PerfilPublico: { id: string };
  SolicitarServico: { profissional: string };
  MinhasSolicitacoes: undefined;
  PainelTrabalhador: undefined;
  MeuPerfil: undefined;
  ConversaPedido: { pedidoId: string; meuId: string };
  AvaliarPedido: { pedidoId: string; nomeTrabalhador: string };
};
