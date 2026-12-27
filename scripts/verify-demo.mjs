import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const folder = mkdtempSync(join(tmpdir(), "schedulo-demo-check-"));
const path = join(folder, "demo.sqlite");
const db = new DatabaseSync(path);
try {
  // Dependency-free smoke check of the real DDL, not a substitute for NestJS integration tests.
  const source = readFileSync(new URL("../apps/api/src/persistence/schedulo-database.ts", import.meta.url), "utf8");
  const blocks = [...source.matchAll(/this\.db\.exec\(`([\s\S]*?)`\)/g)];
  assert.equal(blocks.length, 4, "Expected fresh schema blocks");
  for (const [, sql] of blocks) db.exec(sql);
  const seed = fileURLToPath(new URL("../apps/api/scripts/seed-schedulo.mjs", import.meta.url));
  for (let run = 0; run < 2; run++) {
    execFileSync(process.execPath, [seed], {
      env: { ...process.env, SCHEDULO_DB_PATH: path },
      stdio: "inherit",
    });
  }
  for (const [table, expected] of [
    ["servicio", 4], ["peluquero", 3], ["turno", 16], ["pago", 11],
  ]) assert.equal(db.prepare("SELECT count(*) n FROM " + table).get().n, expected);
  assert.equal(db.prepare("SELECT count(*) n FROM schedule_occupancy").get().n, 15);
  assert.equal(db.prepare("SELECT count(*) n FROM servicio WHERE nombre='Haircut'").get().n, 1);
  assert.equal(db.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
  assert.throws(() => db.exec(`
    INSERT INTO turno (id, solicitud_id, cliente_id, servicio_id, peluquero_id, fecha, inicio,
      duracion_minutos, precio_centavos, servicio_nombre, servicio_duracion_minutos, estado, creado_en)
    SELECT 'overlap', 'overlap', cliente_id, servicio_id, peluquero_id, fecha, inicio,
      duracion_minutos, precio_centavos, servicio_nombre, servicio_duracion_minutos, 'Pending', creado_en
    FROM turno WHERE id='t-01'
  `), /HORARIO_OCUPADO/);
  console.log("Demo smoke check passed: schema, seed idempotency, occupancy and overlap protection.");
} finally {
  db.close();
  rmSync(folder, { recursive: true, force: true });
}
