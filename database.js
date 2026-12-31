import postgres from "postgres";
export function connect(url) {
  const sql = postgres(url, {
    prepare: false,
    max: 3,
    ssl: "verify-full",
    idle_timeout: 20,
  });
  return {
    transaction: (fn) => sql.begin((tx) => fn((s, p = []) => tx.unsafe(s, p))),
    exec: (s) => sql.unsafe(s),
    close: () => sql.end(),
  };
}
export async function local(path) {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = new PGlite(path);
  return {
    transaction: (fn) =>
      db.transaction((tx) =>
        fn(async (s, p = []) => (await tx.query(s, p)).rows),
      ),
    exec: (s) => db.exec(s),
    close: () => db.close(),
  };
}
export const city = (db, fn) =>
  db.transaction(async (q) => {
    await q("set local search_path=city");
    return fn(q);
  });
