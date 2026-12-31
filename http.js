import { randomBytes, createHash } from "node:crypto";
import { city } from "./database.js";
import { verifier } from "./verification.js";
import { readPhoto } from "./photos.js";
import { run, Invalid, check, id } from "./core.js";
const random = () => randomBytes(32).toString("hex");
const hash = (v) => createHash("sha256").update(v).digest("hex");
const env = process.env,
  discord = "https://discord.com/api/v10";
async function get(path, token) {
  const r = await fetch(discord + path, {
    headers: { Authorization: "Bearer " + token },
    signal: AbortSignal.timeout(8000),
  });
  check(
    r.ok,
    "Discord no ha podido identificar tu cuenta. Estado " +
      r.status +
      ". Vuelve a entrar desde WebCity.",
  );
  return r.json();
}
import { membership, guildId } from "./roles.js";
async function member(token, uid) {
  return check(
    await membership(token, guildId, uid, fetch, (message, status, seconds) => {
      const error = new Invalid(message);
      if (status === 429 || status >= 500) {
        error.temporary = true;
        error.retryAfter = seconds;
      }
      throw error;
    }).catch((error) => {
      if (error instanceof Invalid) throw error;
      const issue = new Invalid(
        "Conexión temporalmente interrumpida. Tus datos se conservan.",
      );
      issue.temporary = true;
      issue.retryAfter = 10;
      throw issue;
    }),
    "No se pudo validar la pertenencia a SBRP. Vuelve a iniciar sesión.",
  );
}
export function handler(db, local = false) {
  const origin = local
    ? "http://127.0.0.1:" + (env.BROWSER_TEST ? 4174 : 4173)
    : new URL(env.APP_URL).origin;
  if (!local && !origin.startsWith("https://")) throw Error("HTTPS requerido");
  const verification = verifier(member);
  const offline = local && !env.DISCORD_ID;
  const redirect = origin + "/api/city?route=callback";
  return async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    const reply = (v, status = 200) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(v));
    };
    const go = (url) => {
      res.writeHead(302, { Location: url });
      res.end();
    };
    const cookie = (k, v, t) =>
      k +
      "=" +
      v +
      "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
      t +
      (local ? "" : "; Secure");
    const cookies = Object.fromEntries(
      (req.headers.cookie || "").split("; ").map((p) => p.split("=")),
    );
    const sid = hash(cookies.city || "");
    try {
      const url = new URL(req.url, origin),
        params = url.searchParams,
        route = params.get("route");
      async function login(id, name, avatar, token, verified) {
        const v = random();
        await city(db, async (q) => {
          const [u] = await q(
            "insert into users(id,name,avatar) values($1,$2,$3) on conflict(id) do update set name=excluded.name,avatar=excluded.avatar returning blocked",
            [id, name, avatar],
          );
          check(!u.blocked);
          await q("delete from sessions where expires<=now() or hash=$1", [
            sid,
          ]);
          await q(
            "insert into sessions(hash,uid,token,expires) values($1,$2,$3,now()+interval '8 hours')",
            [hash(v), id, token],
          );
        });
        if (verified) verification.seed(hash(v), verified);
        res.setHeader("Set-Cookie", [
          cookie("city", v, 28800),
          cookie("state", "", 0),
        ]);
      }
      if (route === "login" && !offline) {
        const state = random();
        res.setHeader("Set-Cookie", cookie("state", state, 300));
        return go(
          "https://discord.com/oauth2/authorize?" +
            new URLSearchParams({
              response_type: "code",
              client_id: env.DISCORD_ID,
              redirect_uri: redirect,
              scope: "identify guilds.members.read",
              state,
            }),
        );
      }
      if (route === "callback" && !offline) {
        check(
          env.DISCORD_SECRET,
          "Falta DISCORD_SECRET en el servidor. Configura el archivo .env y vuelve a entrar.",
        );
        check(
          !params.has("error"),
          "Discord no ha autorizado el acceso. Vuelve a entrar desde WebCity.",
        );
        check(
          cookies.state &&
            cookies.state === params.get("state") &&
            params.get("code"),
          "Ha caducado el inicio de sesión o ha cambiado el navegador. Vuelve a entrar desde WebCity.",
        );
        const result = await fetch("https://discord.com/api/oauth2/token", {
          method: "POST",
          body: new URLSearchParams({
            client_id: env.DISCORD_ID,
            client_secret: env.DISCORD_SECRET,
            grant_type: "authorization_code",
            code: params.get("code"),
            redirect_uri: redirect,
          }),
        });
        if (!result.ok) {
          const failure = await result.json().catch(() => ({}));
          throw new Invalid(
            failure.error === "invalid_client"
              ? "Discord no reconoce el ID o el secreto de la aplicación. Revisa las credenciales OAuth2."
              : failure.error === "invalid_grant"
                ? "Código de Discord usado o caducado. Inicia el acceso desde WebCity de nuevo."
                : "Discord no ha completado la autorización. Estado " +
                  result.status,
          );
        }
        const token = (await result.json()).access_token,
          u = await get("/users/@me", token);
        const membershipResult = await member(token, u.id);
        if (local)
          console.log(
            "Discord ha verificado el servidor",
            guildId,
            "Coincidencias",
            membershipResult.verified.matched.length,
          );
        await login(
          u.id,
          u.global_name || u.username,
          u.avatar
            ? "https://cdn.discordapp.com/avatars/" +
                u.id +
                "/" +
                u.avatar +
                ".png"
            : "",
          token,
          membershipResult,
        );
        return go("/");
      }
      if (req.method === "GET" && route === "post") {
        if (!offline) {
          const [s] = await city(db, (q) =>
            q(
              "select uid,token from sessions where hash=$1 and expires>now()",
              [sid],
            ),
          );
          check(s?.token);
          await verification.verify(sid, s, { actor: true });
        }
        const [row] = await city(db, (q) =>
          q(
            "select p.picture from posts p,sessions s join users u on u.id=s.uid where p.id=$1 and s.hash=$2 and s.expires>now() and not u.blocked and (s.token is null)=$3",
            [id(params.get("id")), sid, offline],
          ),
        );
        check(row?.picture);
        res.writeHead(200, {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
        });
        return res.end(Buffer.from(row.picture));
      }
      if (req.method === "GET" && route === "portrait") {
        const n = id(params.get("id"));
        const [session] = await city(db, (q) =>
          q(
            "select s.*,a.uid as owner from sessions s cross join accounts a where a.id=$1 and s.hash=$2 and s.expires>now()",
            [n, sid],
          ),
        );
        check(session && offline !== Boolean(session.token));
        session.roles = [];
        if (session.uid !== session.owner && !offline)
          Object.assign(
            session,
            await verification.verify(sid, session, { actor: n }),
          );
        const bytes = await city(db, (q) => readPhoto(q, session, n));
        res.writeHead(200, {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
        });
        return res.end(bytes);
      }
      check(
        req.method === "POST" &&
          req.headers.origin === origin &&
          req.headers["content-type"] === "application/json",
      );
      let raw = "";
      if (req.body === undefined) {
        for await (const chunk of req) {
          raw += chunk;
          check(raw.length < 450000);
        }
      }
      const input = req.body ?? JSON.parse(raw);
      check(JSON.stringify(input).length < 450000);
      if (route === "logout") {
        await city(db, (q) => q("delete from sessions where hash=$1", [sid]));
        res.setHeader("Set-Cookie", cookie("city", "", 0));
        return reply({ ok: true });
      }
      if (offline && route === "test") {
        check(["Local A", "Local B"].includes(input.name));
        await login(input.name, input.name, "", null);
        return reply({ ok: true });
      }
      const [s] = await city(db, (q) =>
        q("select * from sessions where hash=$1 and expires>now()", [sid]),
      );
      if (!s || offline === Boolean(s.token))
        return input.action
          ? reply(
              {
                error:
                  "Sesión caducada. Vuelve a entrar para guardar el personaje.",
              },
              401,
            )
          : reply({ guest: true, local: offline });
      s.roles = [];
      if (!offline) Object.assign(s, await verification.verify(sid, s, input));
      return reply({ ...(await run(db, s, input)), local: offline });
    } catch (e) {
      if (e.temporary && req.method === "POST")
        return reply({ error: e.message, retryAfter: e.retryAfter }, 503);
      if (!(e instanceof Invalid)) console.error(e.code || e.name);
      if (
        req.method === "GET" &&
        new URL(req.url, origin).searchParams.get("route") === "callback"
      ) {
        const message =
          e instanceof Invalid
            ? e.message
            : "No se pudo contactar con Discord o guardar la sesión.";
        console.warn("Acceso Discord:", message);
        return go("/#error=" + encodeURIComponent(message));
      }
      return reply(
        {
          error:
            e instanceof Invalid
              ? e.message
              : "No se pudo completar la operación",
        },
        400,
      );
    }
  };
}
