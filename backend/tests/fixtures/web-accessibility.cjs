const assert = require("node:assert/strict");
const { createRequire } = require("node:module");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { chromium } = require("playwright-core");

async function openTestBrowser(t) {
  const executablePath = process.env.BICOCERTO_BROWSER;
  const lighthouseRoot = process.env.BICOCERTO_LIGHTHOUSE_ROOT;
  if (!lighthouseRoot) {
    const browser = await chromium.launch({ executablePath, headless: true });
    t.after(() => browser.close());
    return { browser, snapshot: async () => {}, verify: async () => {} };
  }

  const fromLighthouseRoot = createRequire(path.resolve(lighthouseRoot, "package.json"));
  const { startFlow } = await import(pathToFileURL(fromLighthouseRoot.resolve("lighthouse")).href);
  const { launch } = fromLighthouseRoot("puppeteer-core");
  const chrome = await launch({ executablePath, headless: true, args: ["--no-sandbox"] });
  t.after(() => chrome.close());
  const browser = await chromium.connectOverCDP(chrome.wsEndpoint());
  const flows = new Map();

  async function snapshot(page, name) {
    if (!flows.has(page)) {
      const target = await chrome.waitForTarget(candidate =>
        candidate.type() === "page" && candidate.url() === page.url(), { timeout: 5000 });
      const flow = await startFlow(await target.page(), {
        flags: { onlyCategories: ["accessibility"], logLevel: "silent" },
      });
      flows.set(page, flow);
    }
    await flows.get(page).snapshot({ name });
  }

  async function verify() {
    const failures = [];
    for (const flow of flows.values()) {
      const { steps } = await flow.createFlowResult();
      for (const { lhr, name } of steps) {
        const result = lhr.categories.accessibility;
        t.diagnostic(`${name} · Lighthouse ${lhr.lighthouseVersion} · ${result.score * 100}/100`);
        if (lhr.runtimeError) failures.push({ name, error: lhr.runtimeError.message });
        for (const ref of result.auditRefs) {
          const audit = lhr.audits[ref.id];
          if (audit.errorMessage || (audit.score !== null && audit.score < 1)) {
            failures.push({ name, id: ref.id, error: audit.errorMessage,
              nodes: audit.details?.items?.map(item => item.node?.selector).filter(Boolean) });
          }
        }
      }
    }
    assert.deepEqual(failures, [], "Accessibility audits with findings");
  }

  return { browser, snapshot, verify };
}

async function assertVisibleFocus(locator) {
  const focus = await locator.evaluate(node => {
    const target = node.type === "file" ? node.closest("label") : node;
    const style = getComputedStyle(target);
    return {
      current: document.activeElement === node,
      visible: node.matches(":focus-visible"),
      outline: style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2,
    };
  });
  assert.deepEqual(focus, { current: true, visible: true, outline: true });
}

module.exports = { openTestBrowser, assertVisibleFocus };
