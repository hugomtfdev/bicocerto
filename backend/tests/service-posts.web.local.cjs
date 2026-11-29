const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const sharp = require("sharp");
const { chromium } = require("playwright-core");
const { apiLocal } = require("./fixtures/api-local.cjs");
const { setupPostDatabase } = require("./fixtures/service-post-db.cjs");

test("resident publishes and selects a proposal at 200 percent text size", { timeout: 120000 }, async t => {
  const database = await setupPostDatabase();
  t.after(() => database.db.close());
  const api = await apiLocal(database);
  t.after(api.fechar);
  const resident = { ...api.identidade("web-resident"), name: "Moradora de teste" };
  const worker = { ...api.identidade("web-worker"), name: "Encanador de teste" };
  await database.seedResident(resident);
  await database.seedWorker(worker, ["manutencao_residencial"], ["centro"]);
  await api.sync();
  const png = await sharp({ create: { width: 100, height: 80, channels: 3, background: "#0f4c5c" } }).png().toBuffer();
  const origin = "http://127.0.0.1:4382";
  const mock = "http://127.0.0.1:4381";
  const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4382"],
    { cwd: path.resolve(__dirname, "../../web"), stdio: "ignore", windowsHide: true,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
  t.after(() => next.kill());
  let ready = false;
  for (let attempt = 0; attempt < 80 && !ready; attempt++) {
    assert.equal(next.exitCode, null);
    ready = await fetch(origin).then(reply => reply.ok).catch(() => false);
    if (!ready) await delay(150);
  }
  assert.ok(ready);
  const browser = await chromium.launch({ executablePath: process.env.BICOCERTO_BROWSER, headless: true });
  t.after(() => browser.close());
  const errors = [];
  let offline = false;

  async function login(user, expected) {
    const context = await browser.newContext({ viewport: { width: 320, height: 740 }, serviceWorkers: "block" });
    const page = await context.newPage();
    page.on("pageerror", error => errors.push(error.message));
    page.on("dialog", dialog => dialog.accept());
    page.setDefaultTimeout(10000);
    const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
    const jwt = [encode({ alg: "HS256", typ: "JWT" }),
      encode({ sub: user.id, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }), encode(randomUUID())].join(".");
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin === origin) return route.continue();
      if (url.origin === "https://images.example.invalid") return route.fulfill({ body: png, contentType: "image/png" });
      if (url.origin !== mock) return route.abort();
      if (url.pathname === "/auth/v1/token") return route.fulfill({ json: { access_token: jwt, refresh_token: randomUUID(), expires_in: 3600,
        token_type: "bearer", user: { id: user.id, email: user.email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} } } });
      const staged = url.pathname.match(/\/storage\/v1\/object\/upload\/sign\/bicocerto-service-post-media\/(staging\/[a-f\d-]+)/);
      if (staged) {
        api.photos.set(staged[1], new Blob([png]));
        return route.fulfill({ json: { Key: staged[1] } });
      }
      if (offline && user.id === resident.id && url.pathname.includes("/service-requests/posts/") && request.method() === "PATCH") return route.abort();
      if (!url.pathname.startsWith("/api/")) return route.fulfill({ status: 404, json: {} });
      const authed = request.headers().authorization === "Bearer " + jwt;
      const reply = await api.chamar(url.pathname.slice(5) + url.search, {
        method: request.method(), user: authed ? user : undefined, body: request.postDataJSON() ?? undefined,
      });
      return route.fulfill({ status: reply.status, ...(reply.status === 204 ? {} : { json: reply.body }) });
    });
    await page.goto(origin + "/login");
    await page.getByLabel("E-mail", { exact: true }).fill(user.email);
    await page.getByLabel("Senha", { exact: true }).fill("senha-ficticia");
    await page.getByRole("button", { name: "Entrar", exact: true }).click();
    await page.waitForURL("**" + expected);
    return page;
  }

  const owner = await login(resident, "/trabalhadores");
  const helper = await login(worker, "/painel");
  async function width(page) {
    await page.addStyleTag({ content: "html { font-size: 225% !important }" });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  }

  await owner.goto(origin + "/minhas-solicitacoes");
  await owner.getByRole("link", { name: "Publicar pedido", exact: true }).click();
  await owner.getByRole("heading", { name: "O que você precisa?" }).waitFor();
  await owner.getByRole("radio", { name: "Encanamento", exact: true }).check();
  assert.equal(await owner.getByLabel("Título (obrigatório)").inputValue(), "Preciso de encanamento");
  const proceed = () => owner.getByRole("button", { name: "Continuar", exact: true }).click();
  await proceed();
  await owner.getByLabel("Bairro do serviço (obrigatório)").selectOption("centro");
  await owner.getByRole("radio", { name: "Hoje", exact: true }).check();
  await owner.getByRole("checkbox", { name: "À tarde", exact: true }).check();
  await proceed();
  const description = owner.getByLabel("O que precisa ser feito? (obrigatório)");
  await proceed();
  await owner.getByRole("alert").getByRole("link", { name: /10 caracteres/ }).press("Enter");
  assert.equal(await description.evaluate(node => node === document.activeElement), true);
  await description.fill("A torneira da cozinha está pingando.");
  await owner.getByLabel("Orçamento mínimo (opcional)").fill("80,00");
  await owner.getByLabel("Orçamento máximo (opcional)").fill("150,00");
  await owner.getByLabel("Escolher foto do pedido").setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: png });
  await owner.getByLabel("Descrição da foto (opcional)").fill("Torneira com vazamento");
  await owner.getByRole("button", { name: "Adicionar foto", exact: true }).click();
  await owner.getByText("Foto adicionada.", { exact: true }).waitFor();

  offline = true;
  await proceed();
  await owner.getByRole("alert").getByText(/Não foi possível conectar/).waitFor();
  assert.equal(await description.inputValue(), "A torneira da cozinha está pingando.");
  offline = false;
  await width(owner);
  await proceed();
  await owner.getByRole("heading", { name: "Confira seu pedido" }).waitFor();
  await width(owner);
  await helper.getByRole("link", { name: "Pedidos na sua região" }).click();
  await helper.getByText(/Nenhum pedido combina/).waitFor();
  await owner.getByRole("button", { name: "Publicar pedido", exact: true }).click();
  await owner.getByRole("heading", { name: "Seu pedido foi publicado" }).waitFor();
  await owner.getByRole("link", { name: "Ver meu pedido" }).click();
  await owner.getByRole("heading", { name: "Preciso de encanamento" }).waitFor();

  await helper.reload();
  await helper.getByRole("heading", { name: "Preciso de encanamento" }).waitFor();
  await helper.getByLabel("Bairro", { exact: true }).selectOption("jardim_canada");
  await helper.getByText(/Nenhum pedido combina/).waitFor();
  await helper.getByLabel("Bairro", { exact: true }).selectOption("centro");
  await helper.getByRole("link", { name: "Ver pedido de Preciso de encanamento" }).click();
  await helper.getByRole("img", { name: "Torneira com vazamento" }).waitFor();
  const workerPost = helper.url();
  assert.equal(await helper.getByRole("heading", { name: "Contato compartilhado" }).count(), 0);
  await helper.getByRole("button", { name: "Tenho interesse", exact: true }).click();
  await helper.getByText("Sua proposta foi enviada.", { exact: true }).waitFor();
  await owner.getByRole("button", { name: "Atualizar pedido", exact: true }).click();
  await owner.getByRole("button", { name: "Escolher proposta de Encanador de teste" }).click();
  await owner.getByText("Proposta escolhida.", { exact: true }).waitFor();
  await owner.getByText("O morador ainda não compartilhou telefone ou endereço.", { exact: true }).waitFor();
  await owner.getByText("Compartilhar endereço ou telefone", { exact: true }).click();
  await owner.getByLabel("Endereço (opcional)", { exact: true }).fill("Rua das Flores, 20");
  await owner.getByRole("checkbox", { name: "Quero que o profissional escolhido veja os dados acima." }).check();
  await owner.getByRole("button", { name: "Compartilhar dados", exact: true }).click();
  await owner.getByText("Dados compartilhados com o profissional escolhido.", { exact: true }).waitFor();
  await helper.goto(workerPost);
  await helper.getByText("Rua das Flores, 20", { exact: true }).waitFor();
  await helper.getByRole("link", { name: "Abrir conversa" }).waitFor();
  await helper.getByRole("button", { name: "Iniciar serviço", exact: true }).click();
  await helper.getByRole("button", { name: "Concluir serviço", exact: true }).click();
  await helper.getByText("Concluído", { exact: true }).waitFor();
  assert.deepEqual(errors, []);
});
