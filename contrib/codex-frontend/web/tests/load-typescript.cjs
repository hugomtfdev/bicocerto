const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

// Executa o fonte real, resolve imports relativos à origem e preserva identidade
// de módulos dentro de cada teste (como o runtime do aplicativo faz).
module.exports = function load(name, mocks = {}) {
  const sourceRoot = path.join(__dirname, '../src');
  const cache = new Map();
  function execute(source) {
    const filename = path.extname(source) ? source
      : fs.existsSync(source + '.ts') ? source + '.ts' : source + '.tsx';
    if (cache.has(filename)) return cache.get(filename).exports;
    const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const mod = { exports: {} };
    cache.set(filename, mod);
    const resolve = id => {
      if (Object.hasOwn(mocks, id)) return mocks[id];
      if (id.startsWith('@/')) return execute(path.join(sourceRoot, id.slice(2)));
      if (id.startsWith('.')) {
        const target = path.resolve(path.dirname(filename), id);
        return execute(target);
      }
      return require(id);
    };
    new Function('require', 'module', 'exports', output)(resolve, mod, mod.exports);
    return mod.exports;
  }
  return execute(path.resolve(sourceRoot, 'lib', name));
};
