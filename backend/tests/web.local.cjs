// Ensaio opcional contra o build local descrito em docs/validacao.md.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: esperar } = require("node:timers/promises");
const path = require("node:path");
const { chromium } = require("playwright-core");
const { apiLocal } = require("./fixtures/api-local.cjs");

test("duas sessões web do primeiro serviço ao histórico", { timeout: 120000 }, async t => {
  const api = await apiLocal();
  t.after(api.fechar);
  const worker = api.identidade("lia");
  const morador = api.identidade("rui");
  for (const [user, nome, role] of [[worker, "Lia Demonstração", "trabalhador"], [morador, "Rui Demonstração", "contratante"]]) {
    const r = await api.chamar("users/profile", { method: "POST", user, body: {
      nome, role, telefone: "(16) 00000-0000", categorias: ["manutencao_residencial"], subcategorias: ["hidraulica"],
    } });
    assert.equal(r.status, 201);
  }

  const web = path.resolve(__dirname, "../../web");
  const origem = "http://127.0.0.1:4382";
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4382"], {
    cwd: web, stdio: "ignore", windowsHide: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  t.after(() => next.kill());
  let pronto = false;
  for (let i = 0; i < 80 && !pronto; i++) {
    assert.equal(next.exitCode, null, "Porta 4382 precisa estar livre");
    pronto = await fetch(origem).then(r => r.ok).catch(() => false);
    if (!pronto) await esperar(150);
  }
  assert.ok(pronto, "O build local deve estar disponível");
  const browser = await chromium.launch({ executablePath: process.env.BICOCERTO_BROWSER, headless: true });
  t.after(() => browser.close());
  const erros = [];
  async function abrir(user) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
    const page = await ctx.newPage();
    page.setDefaultTimeout(8000);
    page.on("pageerror", e => erros.push(e.message));
    page.on("dialog", d => d.accept());
    await ctx.route("**/*", async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin === origem) return route.continue();
      if (url.origin !== "http://127.0.0.1:4381") return route.abort();
      if (url.pathname === "/auth/v1/token") {
        const exp = Math.floor(Date.now() / 1000) + 3600;
        const b64 = v => Buffer.from(JSON.stringify(v)).toString("base64url");
        const token = [b64({ alg: "HS256", typ: "JWT" }), b64({ sub: user.id, role: "authenticated", exp }), b64(randomUUID())].join(".");
        ctx.token = token;
        return route.fulfill({ json: { access_token: token, refresh_token: randomUUID(), token_type: "bearer", expires_in: 3600,
          user: { id: user.id, email: user.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} } } });
      }
      if (!url.pathname.startsWith("/api/")) return route.fulfill({ status: 404, json: {} });
      const autenticado = ctx.token && req.headers().authorization === "Bearer " + ctx.token;
      const r = await api.chamar(url.pathname.slice(5) + url.search, {
        method: req.method(), user: autenticado ? user : undefined, body: req.postDataJSON() ?? undefined,
      });
      return route.fulfill({ status: r.status, ...(r.status === 204 ? {} : { json: r.body }) });
    });
    await ctx.addInitScript(() => {
      Object.defineProperty(navigator, "share", { configurable: true, value: async ({ url }) => { window.linkCompartilhado = url; } });
    });
    return page;
  }

  async function entrar(page, user) {
    await page.getByLabel("E-mail", { exact: true }).fill(user.email);
    await page.getByLabel("Senha", { exact: true }).fill(randomUUID());
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
  }
  async function ampliar(page, etapa) {
    await page.addStyleTag({ content: "html { font-size: 225% !important }" });
    const medidas = await page.evaluate(() => ({
      pagina: document.documentElement.scrollWidth, janela: innerWidth,
      excesso: [...document.querySelectorAll("main *")].filter(el => el.getBoundingClientRect().right > innerWidth + 1).slice(0, 4).map(el => el.tagName + "." + el.className),
    }));
    assert.ok(medidas.pagina <= medidas.janela + 1, etapa + " " + JSON.stringify(medidas));
  }
  const w = await abrir(worker);
  const m = await abrir(morador);
  const botao = (page, name) => page.getByRole("button", { name });
  const link = (page, name) => page.getByRole("link", { name });

  const cadastro = await abrir(api.identidade("cadastro"));
  await cadastro.setViewportSize({ width: 1440, height: 900 });
  await cadastro.goto(origem);
  await link(cadastro, /Serviços domésticos/).click();
  await cadastro.locator('button[aria-pressed="true"]').filter({ hasText: "Serviços domésticos" }).waitFor();
  await cadastro.goto(origem + "/cadastro?oferecer=1");
  const conta = cadastro.getByRole("heading", { name: "Dados da conta" });
  const trabalho = cadastro.getByRole("heading", { name: "Seu trabalho" });
  await trabalho.waitFor();
  assert.ok((await trabalho.boundingBox()).x > (await conta.boundingBox()).x);
  await cadastro.setViewportSize({ width: 360, height: 800 });
  await cadastro.getByRole("checkbox", { name: /Manutenção residencial/ }).check();
  await cadastro.getByRole("checkbox", { name: /Serviços domésticos/ }).check();
  await cadastro.getByRole("checkbox", { name: /Eletricidade/ }).check();
  await ampliar(cadastro, "Cadastro com as duas categorias");
  const linhasDoNome = await cadastro.getByText("Eletricidade", { exact: true }).evaluate(el => {
    const nome = document.createRange();
    nome.selectNodeContents(el);
    return nome.getClientRects().length;
  });
  assert.equal(linhasDoNome, 1, "Eletricidade deve caber inteira com texto ampliado");
  await botao(cadastro, "Criar conta").click();
  assert.equal(await cadastro.locator("#nome").getAttribute("aria-invalid"), "true");
  await cadastro.getByLabel("Nome completo").fill("Luana Demonstração");
  await cadastro.getByLabel("Telefone").fill("16912345678");
  await cadastro.getByLabel("E-mail", { exact: true }).fill("cadastro@example.invalid");
  await cadastro.locator("#senha").fill("Exemplo123");
  await cadastro.getByRole("checkbox", { name: /Faxina/ }).check();
  await cadastro.route("**/auth/v1/signup*", route => route.fulfill({ json: {
    id: randomUUID(), email: "cadastro@example.invalid", identities: [],
  } }));
  await botao(cadastro, "Criar conta").click();
  await cadastro.getByText(/Confirme o e-mail/).waitFor();
  await cadastro.context().close();

  await w.goto(origem + "/login");
  await entrar(w, worker);
  await link(w, "Adicionar serviço").waitFor();
  await ampliar(w, "Painel vazio");
  await link(w, "Adicionar serviço").click();
  await w.getByLabel("Nome do serviço").fill("Troca de torneira");
  await w.getByLabel("Tipo de serviço").selectOption("hidraulica");
  await ampliar(w, "Cadastro de serviço");
  await botao(w, "Publicar serviço").click();
  await w.getByText("Seu serviço foi publicado.", { exact: false }).waitFor();
  await botao(w, "Compartilhar meu perfil").click();
  const compartilhado = new URL(await w.evaluate(() => window.linkCompartilhado));
  assert.equal(compartilhado.protocol, "https:");
  const perfil = origem + compartilhado.pathname;
  await m.goto(perfil);
  await m.getByRole("heading", { name: "Lia Demonstração" }).waitFor();
  const preferencia = m.getByText("Prefere conversar pelo WhatsApp", { exact: true });
  assert.equal(await preferencia.count(), 0);
  await m.getByText(/ainda não recebeu avaliações/).waitFor();
  const opcao = w.getByLabel("Mostrar no perfil que prefiro conversar pelo WhatsApp");
  await opcao.click();
  await w.getByText("Preferência salva.").waitFor();
  assert.equal(await opcao.isChecked(), true);

  await m.goto(origem + "/trabalhadores");
  await m.getByLabel("Nome do profissional ou serviço").fill("sem resultado");
  await botao(m, "Buscar").click();
  await m.getByText(/Nenhum profissional encontrado para sem resultado/).waitFor();
  await botao(m, "Ver todos os profissionais").click();
  await botao(m, "Manutenção residencial").click();
  await botao(m, "Encanamento").click();
  await ampliar(m, "Mural");
  const ver = link(m, /Ver perfil/);
  await ver.waitFor();
  for (let i = 0; i < 30 && !(await ver.evaluate(el => el === document.activeElement)); i++) await m.keyboard.press("Tab");
  assert.ok(await ver.evaluate(el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"));
  await m.keyboard.press("Enter");
  await preferencia.waitFor();
  assert.equal(await link(m, /^Ligar$|WhatsApp/).count(), 0);
  await ampliar(m, "Perfil público");
  await opcao.click();
  await w.getByText("Preferência salva.").waitFor();
  assert.equal(await opcao.isChecked(), false);
  await m.reload();
  await link(m, "Fazer pedido pelo BicoCerto").waitFor();
  assert.equal(await preferencia.count(), 0);
  await link(m, "Fazer pedido pelo BicoCerto").click();
  await entrar(m, morador);
  await m.waitForURL(perfil + "/pedido");
  await m.locator("#descricao").fill("Minha torneira da cozinha está pingando.");
  await ampliar(m, "Pedido");
  await botao(m, /Enviar pedido para/).click();
  await m.waitForURL(origem + "/minhas-solicitacoes");
  await w.goto(origem + "/painel");
  await botao(w, /Aceitar pedido/).click();
  await link(w, "Abrir conversa").click();
  await w.locator("#campo-mensagem").fill("Posso visitar a cozinha à tarde.");
  await botao(w, "Enviar").click();
  await m.reload();
  await link(m, "Abrir conversa").click();
  await m.getByText("Posso visitar a cozinha à tarde.").waitFor();
  await m.locator("#campo-mensagem").fill("Combinado.");
  await botao(m, "Enviar").click();
  await w.getByText("Combinado.").waitFor();
  await w.goto(origem + "/painel");
  await botao(w, /Iniciar/).click();
  await botao(w, /Concluir/).click();
  await w.getByText(/concluído/i).first().waitFor();
  await m.goto(origem + "/minhas-solicitacoes");
  await botao(m, /Avaliar atendimento/).click();
  await botao(m, /\(5\)/).click();
  await botao(m, "Confirmar avaliação").click();
  await m.getByText(/Sua avaliação: nota 5/).waitFor();
  await m.reload();
  await m.getByText(/Sua avaliação: nota 5/).waitFor();
  assert.deepEqual(erros, []);
});
