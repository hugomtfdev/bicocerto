// Somente para testes. O roteador e os middlewares são os mesmos da API.
const express = require("express");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { isDeepStrictEqual } = require("node:util");

async function apiLocal() {
  const tabelas = Object.fromEntries(
    ["workers", "contractors", "worker_services", "service_requests", "messages", "reviews", "user_presence"].map(t => [t, []])
  );
  const usuarios = new Map();
  function identidade(nome) {
    const token = randomUUID();
    const user = { id: randomUUID(), email: nome + "@example.invalid" };
    usuarios.set(token, user);
    return { ...user, token };
  }

  function projetar(linha, campos) {
    const registro = {};
    for (const coluna of campos.split(/,(?![^()]*\))/).map(c => c.trim())) {
      if (coluna === "*") Object.assign(registro, linha);
      else if (coluna.includes(":")) {
        const [, alias, tabela, filhos] = coluna.match(/^(\w+):(\w+)\(([^)]+)\)$/);
        const relacoes = {
          servicos: () => tabelas.worker_services.filter(s => s.trabalhador_id === linha.id),
          avaliacao: () => tabelas.reviews.filter(a => a.solicitacao_id === linha.id),
          contratante: () => tabelas.contractors.find(c => c.id === linha.contratante_id),
          trabalhador: () => tabelas.workers.find(t => t.id === linha.trabalhador_id),
          servico: () => tabelas.worker_services.find(s => s.id === linha.servico_id),
        };
        if (!(tabela in tabelas)) throw Error("Relação inesperada: " + tabela);
        const itens = relacoes[alias]();
        registro[alias] = Array.isArray(itens) ? itens.map(i => projetar(i, filhos)) : itens ? projetar(itens, filhos) : null;
      } else registro[coluna] = linha[coluna];
    }
    return registro;
  }

  function from(tabela) {
    const filtros = [];
    let campos = "*", insercao, mudancas, excluir, ordem;
    function executar() {
      let linhas = tabelas[tabela].filter(l => filtros.every(f => f(l)));
      if (insercao) {
        const nova = { id: randomUUID(), criado_em: new Date().toISOString(), ...insercao };
        tabelas[tabela].push(nova);
        linhas = [nova];
      }
      if (mudancas) linhas.forEach(l => Object.assign(l, mudancas));
      if (excluir) tabelas[tabela] = tabelas[tabela].filter(l => !linhas.includes(l));
      if (ordem) linhas.sort((a, b) => String(a[ordem.campo]).localeCompare(String(b[ordem.campo])) * ordem.sinal);
      return linhas.map(l => projetar(l, campos));
    }
    const consulta = {
      select(c = "*") { campos = c; return consulta; },
      eq(k, v) {
        const ehContato = k.startsWith("contato_");
        const esperado = ehContato ? JSON.parse(v) : v;
        filtros.push(l => ehContato ? isDeepStrictEqual(l[k], esperado) : l[k] === esperado);
        return consulta;
      },
      is(k, v) { filtros.push(l => (l[k] ?? null) === v); return consulta; },
      gt(k, v) { filtros.push(l => l[k] > v); return consulta; },
      in(k, valores) { filtros.push(l => valores.includes(l[k])); return consulta; },
      contains(k, valores) { filtros.push(l => valores.every(v => l[k].includes(v))); return consulta; },
      order(campo, { ascending }) { ordem = { campo, sinal: ascending ? 1 : -1 }; return consulta; },
      insert(v) { insercao = v; return consulta; },
      update(v) { mudancas = v; return consulta; },
      delete() { excluir = true; return consulta; },
      async maybeSingle() { return { data: executar()[0] ?? null, error: null }; },
      single() { return consulta.maybeSingle(); },
      then(ok, erro) { return Promise.resolve({ data: executar(), error: null }).then(ok, erro); },
    };
    return consulta;
  }
  const config = require.resolve("../../dist/config/supabase");
  require.cache[config] = { id: config, loaded: true, exports: {
    clienteDoUsuario: () => ({ from }),
    publico: { async rpc(_nome, { categoria, area, busca, inicio }) {
      const linhas = tabelas.workers.map(w => {
        const servicos = tabelas.worker_services.filter(s => s.trabalhador_id === w.id);
        const notas = tabelas.reviews.filter(r => r.trabalhador_id === w.id);
        return { id: w.id, nome: w.nome, cidade: w.cidade, categorias: w.categorias, subcategorias: w.subcategorias,
          servicos: servicos.map(({ titulo, subcategoria }) => ({ titulo, subcategoria })),
          nota_media: notas.length ? notas.reduce((s,r) => s+r.nota,0)/notas.length : null, total_avaliacoes: notas.length };
      }).filter(w => (!categoria || w.categorias.includes(categoria)) &&
        (!area || w.subcategorias.includes(area) || w.servicos.some(s => s.subcategoria === area)) &&
        [w.nome, ...w.subcategorias, ...w.servicos.map(s => s.titulo)].some(s => s.toLowerCase().includes(busca)));
      return { data: linhas.slice(inicio, inicio + 30) };
    } },
    supabase: {
    from, auth: { async getUser(token) { return { data: { user: usuarios.get(token) } }; } },
  } } };
  const app = express();
  app.use(express.json());
  app.use("/api", require("../../dist/routes").apiRouter);
  app.use(require("../../dist/middlewares/error.middleware").errorHandler);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = "http://127.0.0.1:" + server.address().port;
  async function chamar(path, { method = "GET", user, body } = {}) {
    const res = await fetch(base + "/api/" + path, { method, headers: {
      "Content-Type": "application/json", ...(user && { Authorization: "Bearer " + user.token }),
    }, body: JSON.stringify(body) });
    return { status: res.status, body: res.status === 204 ? null : await res.json(), headers: res.headers };
  }
  function definirPresenca(user, instante) {
    tabelas.user_presence = tabelas.user_presence.filter(p => p.user_id !== user.id);
    tabelas.user_presence.push({ user_id: user.id, ultimo_sinal_em: instante });
  }
  return { identidade, chamar, definirPresenca, fechar: () => new Promise(resolve => server.close(resolve)) };
}

module.exports = { apiLocal };
