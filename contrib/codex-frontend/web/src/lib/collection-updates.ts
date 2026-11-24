// Retornos PATCH não trazem joins da listagem. Preserva esses campos e aplica
// somente o item confirmado, sem substituir outras mutações por um GET antigo.
export function mergeItem<T extends { id: string }>(items: T[], patch: Partial<T> & { id: string }): T[] {
  return items.map(item => item.id === patch.id ? { ...item, ...patch } : item);
}
