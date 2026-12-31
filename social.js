import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { check } from "./core.js";
import { cleanPhoto } from "./photos.js";
const derive = promisify(scrypt);
export async function social({
  q,
  actor,
  form,
  section,
  action,
  changes,
  list,
  accounts,
}) {
  const [profile] = await q(
    "select handle,locked from social_profiles where actor=$1",
    [actor],
  );
  const app = "Telegram";
  if (!profile)
    form(
      app,
      "register",
      "Crear cuenta",
      "usuario,contraseña:password",
      async (f) => {
        const handle = f.usuario.toLowerCase().replace(/^@/, "");
        check(
          /^[a-z0-9_]{3,24}$/.test(handle),
          "Usa de 3 a 24 letras sin tildes, números o guiones bajos.",
        );
        check(
          f.contraseña.length >= 8,
          "Usa al menos ocho caracteres y una contraseña exclusiva para el rol.",
        );
        check(
          !(
            await q("select actor from social_profiles where handle=$1", [
              handle,
            ])
          ).length,
          "Usuario ocupado",
        );
        const salt = randomBytes(16).toString("hex");
        await q(
          "insert into social_profiles(actor,handle,salt,digest) values($1,$2,$3,$4)",
          [
            actor,
            handle,
            salt,
            (await derive(f.contraseña, salt, 64)).toString("hex"),
          ],
        );
        changes.push({ handle });
      },
    );
  else if (profile.locked)
    form(
      app,
      "login",
      "Iniciar sesión",
      "usuario,contraseña:password",
      async (f) => {
        const [a] = await q(
          "select salt,digest from social_profiles where actor=$1",
          [actor],
        );
        check(
          profile.handle === f.usuario.toLowerCase().replace(/^@/, "") &&
            timingSafeEqual(
              Buffer.from(a.digest, "hex"),
              await derive(f.contraseña, a.salt, 64),
            ),
          "Usuario o contraseña incorrectos",
        );
        await q("update social_profiles set locked=false where actor=$1", [
          actor,
        ]);
      },
    );
  else {
    form(
      app,
      "publish",
      "Publicar como @" + profile.handle,
      "título,descripción:text,imagen?:attachment",
      async (f) => {
        const photo = f.imagen ? await cleanPhoto(f.imagen) : null;
        const [row] = await q(
          "insert into posts(actor,title,body,picture) values($1,$2,$3,$4) returning id",
          [actor, f.título, f.descripción, photo],
        );
        changes.push({ post: row.id });
      },
    );
    form(app, "lock", "Cerrar sesión de Telegram", "", () =>
      q("update social_profiles set locked=true where actor=$1", [actor]),
    );
  }
  if (action) return;
  const posts = await q(
    "select p.id,p.title,p.body,p.created,p.picture is not null as photo,s.handle from posts p join social_profiles s on p.actor=s.actor order by p.id desc",
  );
  section(
    app,
    "Muro público de SBRP",
    posts.map((p) => ({
      title: p.title,
      created: p.created,
      kind: "@" + p.handle,
      data: {
        descripción: p.body,
        imagen: p.photo ? "/api/city?route=post&id=" + p.id : "",
      },
    })),
    "feed",
  );
  const legacy = list("Chat").filter((r) => r.data.members.includes(actor));
  for (const room of legacy) {
    const items = await q(
      "select * from messages where room=$1 order by id desc",
      [room.id],
    );
    section(
      app,
      "Archivo privado · " + room.title,
      items.map((m) => ({
        title: m.body,
        created: m.created,
        kind: accounts.find((a) => a.id === m.author)?.name,
        documento: m.document,
      })),
      "messages",
    );
  }
}
