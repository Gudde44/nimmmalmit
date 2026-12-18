'use strict';
// Kleines Express-Imitat für die Browser-Demo: Routen werden direkt im Browser ausgeführt.
function compile(path) {
  const keys = [];
  const re = path.replace(/:(\w+)/g, (_, k) => { keys.push(k); return '([^/]+)'; });
  return { keys, re: new RegExp('^' + re + '$') };
}

function Router() {
  const stack = [];
  const add = (method) => (path, ...fns) => {
    if (typeof path === 'function') { fns.unshift(path); path = null; }
    stack.push({ method, path, ...(path && method !== 'use' ? compile(path) : {}), fns });
  };
  const r = { get: add('GET'), post: add('POST'), use: add('use'), disable() {}, set() {} };
  r.handle = async (req, res, done) => {
    for (const layer of stack) {
      if (res.finished) return;
      if (layer.method === 'use') {
        if (layer.path) {
          if (req.path !== layer.path && !req.path.startsWith(layer.path + '/')) continue;
          const sub = { ...req, path: req.path.slice(layer.path.length) || '/', baseUrl: layer.path };
          for (const fn of layer.fns) {
            if (fn.handle) { let nx = false; await fn.handle(Object.assign(req, sub), res, () => { nx = true; }); if (!nx) return; }
          }
          continue;
        }
        let nx = false;
        for (const fn of layer.fns) {
          if (fn.length === 4) continue; // Fehlerhandler
          nx = false; await fn(req, res, () => { nx = true; }); if (!nx) return;
        }
        continue;
      }
      if (layer.method !== req.method) continue;
      const m = req.path.match(layer.re);
      if (!m) continue;
      req.params = Object.fromEntries(layer.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      let nx = false;
      for (const fn of layer.fns) { nx = false; await fn(req, res, () => { nx = true; }); if (!nx) return; }
    }
    done && done();
  };
  return r;
}

function express() { return Router(); }
express.Router = Router;
express.static = () => (req, res, next) => next();
express.urlencoded = () => (req, res, next) => next();
module.exports = express;
