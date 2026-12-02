export type RootStackParamList = {
  Entrada: undefined;
  Login: { profissional?: string } | undefined;
  Cadastro: { profissional?: string; oferecer?: boolean } | undefined;
  Mural: { autenticado: true } | undefined;
  PerfilPublico: { id: string; origem?: "contratante" | "previa" };
  SolicitarServico: { profissional: string };
  MinhasSolicitacoes: undefined;
  PainelTrabalhador: undefined;
  Servicos: undefined;
  Conta: { profissional?: boolean } | undefined;
  AdicionarServico: undefined;
  EditarPerfil: undefined;
  MeuPerfil: undefined;
  DetalhePedido: { pedidoId: string; papel: "contratante" | "trabalhador" };
  ConversaPedido: { pedidoId: string; meuId: string; nome: string; descricao: string };
  AvaliarPedido: { pedidoId: string; nomeTrabalhador: string; descricao?: string };
};
