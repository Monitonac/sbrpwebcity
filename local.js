import { createServer } from "node:http";
import { provision } from "./server/catalogue.js";
import { readFileSync, watchFile, existsSync } from "node:fs";
import { parseEnv } from "node:util";
import { local } from "./server/database.js";
import { handler } from "./server/http.js";
const port = process.env.BROWSER_TEST ? 4174 : 4173;
export const db = await local(
  process.env.BROWSER_TEST ? undefined : "./.data-local",
);
await db.exec(readFileSync("schema.sql", "utf8"));
if (!process.env.BROWSER_TEST) await provision(db);
const health = await db.transaction((q) =>
  q(
    "select count(*)::int as total, bool_and(rowsecurity) as secured from pg_tables where schemaname='city'",
  ),
);
if (health[0].total < 11 || !health[0].secured)
  throw Error("Falta inicializar la base city");
console.log("PostgreSQL local verificado", health[0]);
console.log(
  "Sesiones de Discord vigentes",
  (
    await db.transaction((q) =>
      q(
        "select count(*)::int as total from city.sessions where expires>now() and token is not null",
      ),
    )
  )[0].total,
);
let api = handler(db, true);
if (!process.env.BROWSER_TEST && existsSync(".env")) {
  watchFile(".env", { interval: 1500 }, () => {
    try {
      const next = parseEnv(readFileSync(".env", "utf8"));
      if (next.DISCORD_ID && next.DISCORD_SECRET) {
        process.env.DISCORD_ID = next.DISCORD_ID;
        process.env.DISCORD_SECRET = next.DISCORD_SECRET;
        api = handler(db, true);
        console.log("Configuración OAuth actualizada");
      }
    } catch {
      console.error("No se pudo actualizar la configuración");
    }
  });
}
export const server = createServer((req, res) => {
  if (req.headers.host !== "127.0.0.1:" + port) {
    res.writeHead(403);
    return res.end();
  }
  if (req.url.startsWith("/api/city")) return api(req, res);
  const path = req.url === "/" ? "/index.html" : req.url;
  if (!/^\/(index\.html|sbrp\.png|assets\/[\w.-]+)$/.test(path)) {
    res.writeHead(404);
    return res.end();
  }
  try {
    const content = readFileSync("dist" + path);
    res.setHeader(
      "Content-Type",
      path.endsWith(".jpg")
        ? "image/jpeg"
        : path.endsWith(".woff2")
          ? "font/woff2"
          : path.endsWith(".png")
            ? "image/png"
            : path.endsWith(".js")
              ? "text/javascript"
              : path.endsWith(".css")
                ? "text/css"
                : "text/html",
    );
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(port, "127.0.0.1", () =>
  console.log("WebCity local en http://127.0.0.1:" + port),
);
