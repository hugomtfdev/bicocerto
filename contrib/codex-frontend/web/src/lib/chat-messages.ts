import type { Message } from "./types";

// Date.parse normaliza o fuso, mas perde microssegundos. A fração desempata
// instantes no mesmo milissegundo sem depender da quantidade de casas do JSON.
function compareTimestamps(a: string, b: string): number {
  const milliseconds = Date.parse(a) - Date.parse(b);
  if (milliseconds !== 0) return milliseconds;
  const fraction = (value: string) => (value.match(/\.(\d+)/)?.[1] ?? "").padEnd(9, "0").slice(3);
  return fraction(a).localeCompare(fraction(b));
}

// Mensagens são imutáveis neste contrato; releituras da fronteira não precisam
// provocar outro render nem ordenar novamente toda a conversa.
export function mergeMessages(current: Message[], incoming: Message[]): Message[] {
  const unique = new Map(current.map(message => [message.id, message]));
  for (const message of incoming) {
    if (!unique.has(message.id)) unique.set(message.id, message);
  }
  if (unique.size === current.length) return current;
  return [...unique.values()].sort((a, b) =>
    compareTimestamps(a.criado_em, b.criado_em) || a.id.localeCompare(b.id));
}

// O POST exibe a mensagem, mas só o GET confirma o cursor de leitura.
export function readCursor(current: string | null, batch: Message[]): string | null {
  return batch.reduce<string | null>((cursor, message) =>
    cursor === null || compareTimestamps(message.criado_em, cursor) > 0 ? message.criado_em : cursor, current);
}
