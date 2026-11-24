// Apenas o token usado na resposta rejeitada é invalidado; um 401 antigo
// não pode derrubar uma sessão renovada ou de outra conta.
const listeners = new Set<(token: string) => void>();
export function subscribeUnauthorized(listener: (token: string) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function notifyUnauthorized(token: string) {
  listeners.forEach(listener => listener(token));
}
