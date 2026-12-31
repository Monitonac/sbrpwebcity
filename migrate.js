import { provision } from "./server/catalogue.js";
import { readFileSync } from "node:fs";
import { connect } from "./server/database.js";
if (!process.env.DATABASE_URL) throw Error("Falta DATABASE_URL");
const db = connect(process.env.DATABASE_URL);
try {
  await db.exec(readFileSync("schema.sql", "utf8"));
  if (!process.env.BROWSER_TEST) await provision(db);
} finally {
  await db.close();
}
