// Auth e perfil são operações separadas: uma repetição deve consultar antes de criar.
export async function completeProfile<T>(
  read: () => Promise<T>,
  create: () => Promise<T>,
  statusOf: (error: unknown) => number | undefined,
): Promise<T> {
  try { return await read(); }
  catch (error) { if (statusOf(error) !== 404) throw error; }
  try { return await create(); }
  catch (error) {
    // Outra tentativa pode ter concluído o perfil enquanto esta estava em trânsito.
    if (statusOf(error) === 409) return read();
    throw error;
  }
}
