const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");
const path = require("node:path");
const sharp = require("sharp");
const { openTestBrowser, assertVisibleFocus } = require("./fixtures/web-accessibility.cjs");
const { apiLocal } = require("./fixtures/api-local.cjs");

test("worker resumes registration and edits a profile at 200 percent text size", { timeout: 120000 }, async t => {
  const api = await apiLocal();
  t.after(api.fechar);
  const worker = api.identidade("form-worker");
  const photo = await sharp({ create: { width: 120, height: 60, channels: 3, background: "#0f4c5c" } }).png().toBuffer();
  const origin = "http://127.0.0.1:4382";
  const fixture = "http://127.0.0.1:4381";
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "4382"], {
    cwd: path.resolve(__dirname, "../../web"), stdio: "ignore", windowsHide: true,
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });
  t.after(() => server.kill());
  let ready = false;
  for (let attempt = 0; attempt < 80 && !ready; attempt++) {
    assert.equal(server.exitCode, null, "Port 4382 is required for the local build");
    ready = await fetch(origin).then(response => response.ok).catch(() => false);
    if (!ready) await delay(150);
  }
  assert.ok(ready);
  const { browser, snapshot, verify } = await openTestBrowser(t);
  const context = await browser.newContext({ viewport: { width: 320, height: 740 }, serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const browserErrors = [];
  page.on("pageerror", error => browserErrors.push(error.message));
  page.on("dialog", dialog => dialog.accept());

  const base64 = field => Buffer.from(JSON.stringify(field)).toString("base64url");
  const token = [base64({ alg: "HS256", typ: "JWT" }),
    base64({ sub: worker.id, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 }),
    base64(randomUUID())].join(".");
  const identity = { id: worker.id, email: worker.email, aud: "authenticated", role: "authenticated",
    app_metadata: {}, user_metadata: { onboarding_role: "trabalhador" } };
  let offline = false;
  let confirmedIntent = false;
  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === origin) return route.continue();
    if (url.origin === "https://images.example.invalid") return route.fulfill({ body: photo, contentType: "image/png" });
    if (url.origin !== fixture) return route.abort();
    if (url.pathname === "/auth/v1/signup") {
      confirmedIntent = request.postDataJSON().data.onboarding_role === "trabalhador";
      return route.fulfill({ json: { user: identity } });
    }
    if (url.pathname === "/auth/v1/token") return route.fulfill({ json: { access_token: token, refresh_token: randomUUID(),
      token_type: "bearer", expires_in: 3600, user: identity } });
    const staged = url.pathname.match(/\/storage\/v1\/object\/upload\/sign\/bicocerto-worker-media\/(staging\/[0-9a-f-]+)/);
    if (staged) {
      api.photos.set(staged[1], new Blob([photo]));
      return route.fulfill({ json: { Key: staged[1] } });
    }
    if (offline && url.pathname === "/api/users/worker-draft" && request.method() === "PUT") return route.abort();
    if (!url.pathname.startsWith("/api/")) return route.fulfill({ status: 404, json: {} });
    const authorized = request.headers().authorization === "Bearer " + token;
    const result = await api.chamar(url.pathname.slice(5) + url.search, {
      method: request.method(), user: authorized ? worker : undefined, body: request.postDataJSON() ?? undefined,
    });
    return route.fulfill({ status: result.status, ...(result.status === 204 ? {} : { json: result.body }) });
  });

  async function checkWidth() {
    await page.addStyleTag({ content: "html { font-size: 225% !important }" });
    const dimensions = await page.evaluate(() => ({ content: document.documentElement.scrollWidth, viewport: innerWidth }));
    assert.ok(dimensions.content <= dimensions.viewport + 1, JSON.stringify(dimensions));
  }

  const next = () => page.getByRole("button", { name: "Continuar", exact: true }).click();
  await page.goto(origin + "/cadastro");
  const workerRole = page.getByRole("button", { name: "Sou trabalhador" });
  await workerRole.waitFor();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await assertVisibleFocus(workerRole);
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Sua conta" }).waitFor();
  await assertVisibleFocus(page.getByRole("heading", { name: "Oferecer meu trabalho" }));
  await page.getByText("Etapa 1 de 5", { exact: true }).waitFor();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Pular para o formulário");
  await page.keyboard.press("Enter");
  const email = page.getByLabel("E-mail (obrigatório)");
  await assertVisibleFocus(email);
  await email.fill(worker.email);
  const password = page.getByLabel("Senha (obrigatória)");
  await page.keyboard.press("Tab");
  await assertVisibleFocus(password);
  await password.fill("senha-ficticia");
  await page.getByRole("button", { name: "Mostrar senha" }).click();
  assert.equal(await password.getAttribute("type"), "text");
  await page.getByRole("button", { name: "Ocultar senha" }).click();
  await checkWidth();
  await snapshot(page, "Worker account");
  await next();
  const confirmation = page.getByRole("heading", { name: "Confirme seu e-mail" });
  await confirmation.waitFor();
  assert.equal(await confirmation.evaluate(node => node === document.activeElement), true);
  await snapshot(page, "Worker email confirmation");
  assert.ok(confirmedIntent);
  await page.getByRole("link", { name: "Entrar depois de confirmar" }).click();
  await page.getByLabel("E-mail", { exact: true }).fill(worker.email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-ficticia");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page.getByRole("heading", { name: "Seu nome e telefone" }).waitFor();

  const name = page.getByLabel("Nome (obrigatório)", { exact: true });
  const phone = page.getByLabel("Telefone com DDD (obrigatório)");
  await name.fill("Maria de Sá");
  await phone.fill("123");
  await next();
  const phoneError = page.getByRole("alert").getByRole("link", { name: /Telefone com DDD/ });
  await page.keyboard.press("Tab");
  await assertVisibleFocus(phoneError);
  await page.keyboard.press("Enter");
  await assertVisibleFocus(phone);
  assert.equal(await phone.getAttribute("aria-invalid"), "true");
  assert.match(await phone.getAttribute("aria-describedby"), /worker-telefone-error/);
  await snapshot(page, "Worker phone error");
  await phone.fill("+55 (16) 91234-5678");
  await phone.press("Tab");
  await page.getByText("Rascunho salvo.", { exact: true }).waitFor();
  await page.reload();
  await page.getByRole("heading", { name: "Seu nome e telefone" }).waitFor();
  assert.equal(await name.inputValue(), "Maria de Sá");
  assert.equal(await phone.inputValue(), "(16) 91234-5678");
  await checkWidth();
  await next();

  offline = true;
  await page.getByRole("checkbox", { name: "Manutenção residencial" }).check();
  await page.getByRole("checkbox", { name: "Centro", exact: true }).check();
  await page.getByText("Não foi possível salvar. Seus dados continuam nesta tela.").waitFor();
  assert.equal(await page.getByRole("checkbox", { name: "Centro", exact: true }).isChecked(), true);
  offline = false;
  await page.getByRole("button", { name: "Tentar salvar rascunho novamente" }).click();
  await page.getByText("Rascunho salvo.", { exact: true }).waitFor();
  await checkWidth();
  await snapshot(page, "Worker services and area");
  await next();

  await page.getByRole("heading", { name: "Fotos do seu trabalho" }).waitFor();
  await page.getByText("Etapa 4 de 5", { exact: true }).waitFor();
  await page.getByLabel("Escolher foto", { exact: true }).setInputFiles({ name: "sample.png", mimeType: "image/png", buffer: photo });
  await page.getByLabel("Descrição da foto (obrigatória se enviar)").fill("Teste de torneira");
  await page.getByRole("button", { name: "Adicionar foto", exact: true }).click();
  await page.getByText("Foto adicionada.", { exact: false }).waitFor();
  await checkWidth();
  await snapshot(page, "Worker photo and description");
  await next();
  await page.getByRole("heading", { name: "Confira seus dados" }).waitFor();
  await page.getByText("Etapa 5 de 5", { exact: true }).waitFor();
  await checkWidth();
  await snapshot(page, "Worker profile review");
  await page.getByRole("button", { name: "Criar meu perfil" }).click();
  await page.waitForURL("**/painel");

  await page.getByRole("link", { name: "Editar meu perfil" }).click();
  await page.getByRole("link", { name: "Editar meus dados" }).click();
  await page.getByRole("heading", { name: "Seu nome e telefone" }).waitFor();
  await page.getByText("Etapa 1 de 4", { exact: true }).waitFor();
  assert.equal(await phone.inputValue(), "(16) 91234-5678");
  await snapshot(page, "Worker profile editing");
  await phone.fill("16911112222");
  await next();
  await next();
  await next();
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  await page.getByRole("heading", { name: "Seu perfil foi salvo" }).waitFor();

  const { body: privateProfile } = await api.chamar("workers/me", { user: worker });
  assert.equal(privateProfile.telefone, "(16) 91111-2222");
  await page.goto(origin + "/trabalhadores/" + worker.id);
  await page.getByRole("img", { name: "Teste de torneira" }).waitFor();
  assert.equal(await page.getByRole("img", { name: "Teste de torneira" }).count(), 1);
  assert.equal(await page.getByText(privateProfile.telefone, { exact: true }).count(), 0);
  assert.deepEqual(browserErrors, []);
  await verify();
});
