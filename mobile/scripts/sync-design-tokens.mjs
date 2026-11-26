import { readFile, writeFile } from "node:fs/promises";

const source = new URL("../../web/src/app/globals.css", import.meta.url);
const destination = new URL("../src/lib/design-tokens.generated.ts", import.meta.url);
const css = await readFile(source, "utf8");
const root = css.match(/:root\s*\{([^}]+)\}/)?.[1];

if (!root) throw new Error("Bloco :root dos tokens de design não encontrado.");

const properties = Object.fromEntries(
  [...root.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
);

function token(name) {
  const value = properties[name];
  if (!value) throw new Error(`Token ausente: --${name}`);

  const alias = /^var\(--([\w-]+)\)$/.exec(value);
  if (alias) return token(alias[1]);
  if (/^-?\d+(\.\d+)?(px)?$/.test(value)) return Number.parseFloat(value);
  return value;
}

function group(mapping) {
  return Object.fromEntries(Object.entries(mapping).map(([key, name]) => [key, token(name)]));
}

const tokens = {
  cor: group({
    creme: "cor-creme",
    branco: "cor-branco",
    borda: "cor-borda",
    texto: "cor-texto",
    secundario: "cor-secundario",
    petroleo: "cor-petroleo",
    ambar: "cor-ambar",
    ambarEscuro: "cor-ambar-escuro",
    pendente: "cor-pendente",
    aceito: "cor-aceito",
    emAndamento: "cor-em-andamento",
    concluido: "cor-concluido",
    recusado: "cor-recusado",
  }),
  espaco: group(Object.fromEntries(
    Object.keys(properties)
      .filter((name) => /^espaco-\d+$/.test(name))
      .map((name) => [name.slice("espaco-".length), name]),
  )),
  raio: group({
    campo: "raio-campo",
    card: "raio-card",
    pill: "raio-pill",
    marcador: "raio-marcador",
  }),
  fonte: group({
    familia: "fonte-familia",
    menor: "fonte-menor",
    menorAltura: "fonte-menor-altura",
    corpo: "fonte-corpo",
    destaque: "fonte-destaque",
    subtitulo: "fonte-subtitulo",
    titulo: "fonte-titulo",
    tituloGrande: "fonte-titulo-grande",
  }),
  sombra: group({
    shadowColor: "sombra-cor",
    shadowOpacity: "sombra-opacidade",
    shadowRadius: "sombra-raio",
    elevation: "sombra-elevacao",
  }),
  sombraOffset: { width: 0, height: token("sombra-y") },
  alvoToque: token("alvo-toque"),
  foco: group({ espessura: "foco-espessura", distancia: "foco-distancia" }),
  tamanhoIcone: token("icone-tamanho"),
};

const output = "// Gerado de web/src/app/globals.css. Atualize com node mobile/scripts/sync-design-tokens.mjs.\n"
  + `export const tokens = ${JSON.stringify(tokens, null, 2)} as const;\n`;

if (process.argv.includes("--check")) {
  if ((await readFile(destination, "utf8")).replace(/\r\n/g, "\n") !== output) {
    throw new Error("Os tokens do app estão desatualizados. Rode o script sem --check.");
  }
} else {
  await writeFile(destination, output);
}
