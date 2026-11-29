// Somente para testes. O roteador e os middlewares são os mesmos da API.
const express = require("express");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");

async function apiLocal(database) {
  const tabelas = Object.fromEntries(
    ["workers", "contractors", "worker_services", "service_requests", "messages", "reviews", "worker_form_drafts", "worker_media", "service_request_proposals", "service_request_media", "service_request_contact", "service_request_reports"].map(t => [t, []])
  );
  const usuarios = new Map();
  const photos = new Map();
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
          worker: () => tabelas.workers.find(w => w.id === linha.worker_id),
          post: () => tabelas.service_requests.find(r => r.id === linha.request_id),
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
    let campos = "*", insercao, mudancas, excluir, limit;
    const ordering = [];
    function executar() {
      let linhas = tabelas[tabela].filter(l => filtros.every(f => f(l)));
      if (insercao) {
        const nova = { id: randomUUID(), criado_em: new Date().toISOString(), ...insercao };
        if (tabela === "service_requests") {
          nova.request_kind ??= "direct";
          nova.atualizado_em ??= nova.criado_em;
        }
        if (tabela === "workers") Object.assign(nova, { profile_revision: 0, service_neighborhoods: [], prefere_whatsapp: false });
        tabelas[tabela].push(nova);
        linhas = [nova];
      }
      if (mudancas) linhas.forEach(l => Object.assign(l, mudancas));
      if (excluir) tabelas[tabela] = tabelas[tabela].filter(l => !linhas.includes(l));
      if (ordering.length) linhas.sort((first, second) => {
        for (const { campo, sinal } of ordering) {
          if (first[campo] === second[campo]) continue;
          return (first[campo] < second[campo] ? -1 : 1) * sinal;
        }
        return 0;
      });
      if (limit !== undefined) linhas = linhas.slice(0, limit);
      return linhas.map(l => projetar(l, campos));
    }
    const consulta = {
      select(c = "*") { campos = c; return consulta; },
      eq(k, v) { filtros.push(l => l[k] === v); return consulta; },
      gt(k, v) { filtros.push(l => l[k] > v); return consulta; },
      in(k, valores) { filtros.push(l => valores.includes(l[k])); return consulta; },
      contains(k, valores) { filtros.push(l => valores.every(v => l[k].includes(v))); return consulta; },
      order(campo, { ascending }) { ordering.push({ campo, sinal: ascending ? 1 : -1 }); return consulta; },
      limit(maximum) { limit = maximum; return consulta; },
      or(filter) {
        const match = filter.match(/^(\w+)\.lt\.([^,]+),and\(\1\.eq\.\2,id\.lt\.([^)]+)\)$/);
        if (!match) throw new Error("Unexpected test cursor");
        const [, field, timestamp, id] = match;
        filtros.push(row => row[field] < timestamp || (row[field] === timestamp && row.id < id));
        return consulta;
      },
      insert(v) { insercao = v; return consulta; },
      update(v) { mudancas = v; return consulta; },
      delete() { excluir = true; return consulta; },
      async maybeSingle() { return { data: executar()[0] ?? null, error: null }; },
      single() { return consulta.maybeSingle(); },
      then(ok, erro) { return Promise.resolve({ data: executar(), error: null }).then(ok, erro); },
    };
    return consulta;
  }

  async function sync() {
    if (database) await database.sync(tabelas);
  }
  async function rpc(name, options) {
    if (database) {
      const result = await database.rpc(name, options);
      await sync();
      return result;
    }
    const { owner_id: owner } = options;
    const userIsResident = tabelas.contractors.some(row => row.id === owner);
    const worker = tabelas.workers.find(row => row.id === owner);
    const draft = tabelas.worker_form_drafts.find(row => row.user_id === owner);
    const result = (status, data = {}) => ({ error: null, data: { status, ...data } });
    if (userIsResident) return result(name === "commit_worker_form" ? "profile_exists" : "forbidden");

    if (name === "save_worker_form_draft") {
      if ((draft?.version ?? null) !== options.expected_version) return result("conflict");
      const next = {
        user_id: owner, step: options.draft_step, form_values: options.draft_values,
        version: (draft?.version ?? 0) + 1, expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
      };
      if (draft) Object.assign(draft, next);
      else tabelas.worker_form_drafts.push(next);
      return result("saved", { draft: next });
    }

    if (name === "reserve_worker_media") {
      const id = randomUUID();
      tabelas.worker_media.push({
        id, user_id: owner, kind: options.asset_kind, description: options.asset_description,
        status: "pending", created_at: new Date().toISOString(),
      });
      return result("reserved", { id });
    }

    if (name === "commit_worker_form") {
      if (options.editing && !worker) return result("forbidden");
      if (!options.editing && worker) return result("profile_exists");
      if (!draft || draft.version !== options.draft_version ||
          (options.editing && (worker.profile_revision ?? 0) !== options.expected_revision)) return result("conflict");
      const assets = tabelas.worker_media.filter(photo => photo.user_id === owner);
      const selected = assets.filter(photo => options.selected_media?.includes(photo.id) && ["ready", "published"].includes(photo.status));
      if (options.selected_media && selected.length !== options.selected_media.length) return result("invalid_media");

      const profile = { ...worker, ...options.profile_values,
        id: owner, email: options.owner_email, profile_revision: options.editing ? (worker.profile_revision ?? 0) + 1 : 0 };
      if (worker) Object.assign(worker, profile);
      else tabelas.workers.push(profile);
      for (const asset of assets) {
        if (selected.includes(asset)) asset.status = "published";
        else if (options.selected_media && asset.status === "published") asset.status = "discarded";
      }
      tabelas.worker_form_drafts = tabelas.worker_form_drafts.filter(row => row.user_id !== owner);
      return result("saved", { profile });
    }
    throw new Error("Unexpected test RPC " + name);
  }

  const storage = { from: () => ({
    createSignedUploadUrl: async path => ({ data: { path, token: "local-image-token" }, error: null }),
    createSignedUrls: async paths => ({ data: paths.map(path => ({ path, signedUrl: "https://images.example.invalid/" + path })), error: null }),
    download: async path => ({ data: photos.get(path) ?? null, error: null }),
    upload: async (path, data) => { photos.set(path, new Blob([data])); return { error: null }; },
  }) };
  const config = require.resolve("../../dist/config/supabase");
  require.cache[config] = { id: config, loaded: true, exports: { supabase: {
    from, rpc, storage, auth: { async getUser(token) { return { data: { user: usuarios.get(token) } }; } },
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
  return { identidade, chamar, photos, sync, fechar: () => new Promise(resolve => server.close(resolve)) };
}

module.exports = { apiLocal };
