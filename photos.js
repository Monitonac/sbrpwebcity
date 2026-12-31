import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { check, Invalid } from "./core.js";
export async function cleanPhoto(encoded, portrait = false) {
  check(
    typeof encoded === "string" &&
      encoded.length <= 410000 &&
      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(encoded),
    "Selecciona una fotografía válida desde tu dispositivo.",
  );
  let photo;
  try {
    const source = sharp(Buffer.from(encoded.split(",")[1], "base64"), {
      limitInputPixels: 2048 * 2048,
      failOn: "warning",
    });
    const info = await source.metadata();
    if (info.format !== "jpeg" || info.width < 32 || info.height < 32)
      throw Error();
    photo = await source
      .rotate()
      .resize(portrait ? 384 : 1280, portrait ? 384 : 1280, {
        fit: portrait ? "cover" : "inside",
        withoutEnlargement: !portrait,
      })
      .jpeg({ quality: 86 })
      .toBuffer();
  } catch {
    throw new Invalid("No se pudo leer la foto. Prueba con otra imagen.");
  }
  return photo;
}
export async function savePhoto(q, account, encoded) {
  const photo = await cleanPhoto(encoded, true);
  await q(
    "insert into portraits(account_id,photo) values($1,$2) on conflict(account_id) do update set photo=excluded.photo",
    [account, photo],
  );
  return "/api/city?route=portrait&id=" + account + "&v=" + randomUUID();
}
export async function readPhoto(q, session, n) {
  const [row] = await q(
    "select a.uid,p.photo from portraits p join accounts a on a.id=p.account_id join users u on u.id=$2 where p.account_id=$1 and a.active and not u.blocked",
    [n, session.uid],
  );
  check(
    row &&
      (row.uid === session.uid ||
        session.roles.some((r) => ["policía", "justicia"].includes(r))),
  );
  return Buffer.from(row.photo);
}
