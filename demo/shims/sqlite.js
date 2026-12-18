'use strict';
// node:sqlite (DatabaseSync) auf sql.js abgebildet.
let SQL;
function setSQL(s) { SQL = s; }
class DatabaseSync {
  constructor(bytes) { this.db = bytes instanceof Uint8Array ? new SQL.Database(bytes) : new SQL.Database(); }
  exec(sql) { this.db.exec(sql); }
  close() { this.db.close(); }
  prepare(sql) {
    const db = this.db;
    const fix = (a) => a.map((v) => (v === undefined ? null : typeof v === 'bigint' ? Number(v) : v));
    return {
      all: (...a) => { const st = db.prepare(sql); st.bind(fix(a)); const out = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out; },
      get: (...a) => { const st = db.prepare(sql); st.bind(fix(a)); const r = st.step() ? st.getAsObject() : undefined; st.free(); return r; },
      run: (...a) => {
        db.run(sql, fix(a));
        return { changes: db.getRowsModified(), lastInsertRowid: db.exec('SELECT last_insert_rowid()')[0].values[0][0] };
      },
    };
  }
}
module.exports = { DatabaseSync, setSQL };
