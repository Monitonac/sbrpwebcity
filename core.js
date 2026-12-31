import { randomUUID, randomInt } from "node:crypto";
import { city } from "./database.js";
import { z } from "zod";
import { economy } from "./economy.js";
import { institutions } from "./institutions.js";
import { community } from "./community.js";
import { administration } from "./admin.js";
export class Invalid extends Error {}
export function check(value, msg = "Operación no autorizada") {
  if (!value) throw new Invalid(msg);
  return value;
}
import { savePhoto } from "./photos.js";
import { internal } from "./roles.js";
export const today = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
export const euros = (n) => (n / 100).toFixed(2) + " €";
export const id = (n) => {
  check(Number.isSafeInteger(+n) && +n > 0, "Identificador incorrecto");
  return +n;
};
export const money = (x) => {
  check(
    /^\d{1,11}([.,]\d{1,2})?$/.test(x),
    "Introduce un importe positivo con dos decimales como máximo",
  );
  return id(Math.round(Number(x.replace(",", ".")) * 100));
};
export const birth = (d) =>
  check(
    /^\d{4}-\d\d-\d\d$/.test(d) &&
      d >= "1900-01-01" &&
      d <= today() &&
      Number.isFinite(Date.parse(d)) &&
      new Date(d).toISOString().startsWith(d),
    "Fecha incorrecta",
  );
export const avatar = (u) => {
  check(
    !u || /^https:\/\/cdn\.discordapp\.com\/[\w./%-]+$/.test(u),
    "Usa una imagen de cdn.discordapp.com",
  );
  return u || "";
};
export const personal =
  "nombre,nacimiento:date,nacionalidad,plaza:1|2,foto:photo";
export async function run(db, session, input) {
  const parsed = z
    .object({
      actor: z.number().int().nonnegative().default(0),
      action: z.string().max(120).optional(),
      op: z.uuid().optional(),
      fields: z.record(z.string().max(40), z.string().max(410000)).default({}),
    })
    .safeParse(input);
  check(parsed.success, "Petición incorrecta");
  const { actor, action, op, fields } = parsed.data;
  return city(db, async (q) => {
    if (!action) await q("set transaction isolation level repeatable read");
    const [cfg] = await q(
      "select * from control" + (action ? " for update" : ""),
    );
    const [user] = await q("select * from users where id=$1", [session.uid]);
    check(user && !user.blocked);
    const rights = [
      ...new Set([
        ...session.roles,
        ...user.extra.filter((r) => internal.includes(r)),
      ]),
    ];
    const can = (...rs) =>
      rs.some(
        (r) =>
          rights.includes(r) ||
          (rights.includes("general") && internal.includes(r)),
      );
    check(!cfg.maintenance || can("sistemas"), "Sistema en mantenimiento");
    const success = async () =>
      !actor && action === "Inicio/new"
        ? {
            ok: true,
            mine: (
              await q(
                "select * from accounts where uid=$1 and active order by id",
                [user.id],
              )
            ).map((a) => ({ ...a, balance: +a.balance, cash: +a.cash })),
          }
        : { ok: true };
    if (action) {
      check(op, "Falta identificador");
      const [old] = await q("select * from audit where id=$1", [op]);
      if (old) {
        check(
          old.uid === user.id &&
            old.actor === (actor || null) &&
            old.action === action,
        );
        return success();
      }
    }
    const accounts = await q("select * from accounts order by id");
    for (const a of accounts) {
      a.balance = +a.balance;
      a.cash = +a.cash;
    }
    const account = (n) =>
      check(
        accounts.find((a) => a.id === +n && a.active),
        "Cuenta no disponible",
      );
    const character = (n) => {
      const a = account(n);
      check(a.kind === "Persona", "Selecciona un personaje");
      return a;
    };
    const mine = accounts.filter((a) => a.uid === user.id && a.active);
    const me = actor ? character(actor) : null;
    if (me) check(me.uid === user.id);
    const forms = [],
      changes = [],
      jobs = [];
    const form = (app, key, label, spec, fn, at = "") => {
      const code = app + "/" + key;
      if (!action) forms.push({ app, code, label, spec, at });
      else if (action === code)
        jobs.push(async () => {
          const values = Object.create(null);
          for (const field of spec.split(",").filter(Boolean)) {
            const [name, type] = field.split(":"),
              k = name.replace("?", ""),
              v = (fields[k] || "").trim();
            check(v || name.endsWith("?"), "Falta " + k);
            if (type?.includes("|"))
              check(type.split("|").includes(v), "Opción incorrecta");
            if (type === "date" && v)
              check(
                /^\d{4}-\d\d-\d\d$/.test(v) &&
                  Number.isFinite(Date.parse(v)) &&
                  new Date(v).toISOString().startsWith(v),
                "Fecha inválida",
              );
            check(
              v.length <=
                (["photo", "attachment"].includes(type)
                  ? 410000
                  : type === "text"
                    ? 5000
                    : 160),
              "Texto demasiado largo",
            );
            values[k] = v;
          }
          await fn(values);
        });
    };
    async function update(table, row, patch) {
      check(["users", "accounts", "records", "control"].includes(table));
      const keys = Object.keys(patch);
      const args = keys.map((k) =>
        typeof patch[k] === "object" ? JSON.stringify(patch[k]) : patch[k],
      );
      await q(
        "update " +
          table +
          " set " +
          keys
            .map(
              (k, i) => k + "=$" + (i + 2) + (k === "extra" ? "::jsonb" : ""),
            )
            .join(",") +
          " where id=$1",
        [row.id, ...args],
      );
      changes.push({
        table,
        id: row.id,
        before: Object.fromEntries(keys.map((k) => [k, row[k]])),
        after: patch,
      });
      Object.assign(row, patch);
    }
    async function open(kind, name, owner = null, data = {}, uid = null) {
      const [a] = await q(
        "insert into accounts(kind,name,owner,data,uid) values($1,$2,$3,$4,$5) returning *",
        [kind, name, owner, JSON.stringify(data), uid],
      );
      changes.push({ account: a.id, kind, name, uid, owner, data });
      accounts.push(a);
      return a;
    }
    const create = async (f, uid = user.id) => {
      birth(f.nacimiento);
      check(
        accounts.filter((a) => a.uid === uid && a.active).length < 2,
        "Máximo dos personajes",
      );
      const plaza = Number(f.plaza);
      check(
        [1, 2].includes(plaza) &&
          !accounts.some(
            (a) => a.uid === uid && a.active && a.data.plaza === plaza,
          ),
        "Esta plaza ya tiene personaje. Elige la otra.",
      );
      const a = await open(
        "Persona",
        f.nombre,
        null,
        {
          nombre: f.nombre,
          nacimiento: f.nacimiento,
          nacionalidad: f.nacionalidad,
          plaza,
          dni: randomUUID().slice(0, 8).toUpperCase() + randomInt(10),
        },
        uid,
      );
      const foto = await savePhoto(q, a.id, f.foto);
      await update("accounts", a, { data: { ...a.data, foto } });
    };
    if (!me)
      form("Inicio", "new", "Crear personaje", personal, (f) => create(f));
    const response = {
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        rights,
        verified: session.verified,
        forces: session.forces,
      },
      mine,
      forms,
      sections: [],
    };
    if (me) {
      const records = await q("select * from records order by id desc");
      for (const r of records) {
        r.amount = +r.amount;
        if (
          r.kind === "Licencia" &&
          r.status === "Válida" &&
          r.data.caducidad &&
          r.data.caducidad < today()
        )
          r.status = "Caducada";
      }
      const list = (...types) => records.filter((r) => types.includes(r.kind));
      const record = (n, ...types) =>
        check(
          list(...types).find((r) => r.id === +n),
          "Registro inexistente",
        );
      async function add(
        kind,
        a,
        title,
        {
          b = null,
          amount = 0,
          parent = null,
          status = "Activo",
          data = {},
        } = {},
      ) {
        const [r] = await q(
          "insert into records(kind,a,title,b,amount,parent,status,data) values($1,$2,$3,$4,$5,$6,$7,$8) returning *",
          [kind, a, title, b, amount, parent, status, JSON.stringify(data)],
        );
        r.amount = +r.amount;
        records.unshift(r);
        changes.push({ created: r });
        return r;
      }
      const note = (a, title, app) => add("Aviso", a, title, { data: { app } });
      function section(app, title, rows, style = "") {
        if (!action) response.sections.push({ app, title, rows, style });
      }
      const owns = (a) =>
        a.id === actor || (a.owner === actor && a.kind === "Empresa");
      const held = (a) =>
        Math.min(
          a.balance,
          a.frozen
            ? a.balance
            : list("Embargo")
                .filter(
                  (r) => r.a === a.id && r.status === "Activo" && !r.parent,
                )
                .reduce((s, r) => s + (r.amount || a.balance), 0),
        );
      async function move(src, dst, n, title) {
        id(n);
        check(src !== dst, "Cuenta repetida");
        if (src) {
          const a = account(src);
          check(
            !a.frozen && a.balance - held(a) >= n,
            "Saldo disponible insuficiente o bloqueado",
          );
          await update("accounts", a, { balance: a.balance - n });
        }
        if (dst) {
          const a = account(dst);
          check(!a.frozen, "Cuenta congelada");
          await update("accounts", a, { balance: a.balance + n });
        }
        await q(
          "insert into movements(op,src,dst,amount,title) values($1,$2,$3,$4,$5)",
          [op, src, dst, n, title],
        );
        for (const nId of [src, dst].filter(Boolean)) {
          const a = account(nId);
          if (a.owner || a.uid)
            await note(
              a.owner || nId,
              (nId === src ? "−" : "+") + euros(n) + " · " + title,
              "Banco",
            );
        }
      }
      const ctx = {
        forces: session.forces || [],
        q,
        cfg,
        user,
        actor,
        me,
        can,
        form,
        update,
        open,
        accounts,
        account,
        character,
        create,
        list,
        record,
        add,
        note,
        section,
        owns,
        held,
        move,
        changes,
        action,
      };
      form("Perfil", "edit", "Cambiar foto", "foto:photo", async (f) =>
        update("accounts", me, {
          data: { ...me.data, foto: await savePhoto(q, me.id, f.foto) },
        }),
      );
      section(
        "Perfil",
        "Documentación e historial",
        records
          .filter(
            (r) =>
              r.a === actor &&
              ![
                "Chat",
                "Lectura",
                "Aviso",
                "Producto",
                "Modelo",
                "Permiso",
              ].includes(r.kind),
          )
          .map((r) =>
            r.kind === "Vivienda" ? { ...r, data: { ...r.data } } : r,
          ),
      );
      section(
        "Avisos",
        "Bandeja",
        list("Aviso").filter((r) => r.a === actor),
      );
      form("Avisos", "read", "Marcar como leídos", "", async () => {
        for (const r of list("Aviso").filter(
          (r) => r.a === actor && r.status === "Activo",
        ))
          await update("records", r, { status: "Leído" });
      });
      for (const install of [economy, institutions, community, administration])
        await install(ctx);
    }
    if (!action) return response;
    check(jobs.length === 1);
    await jobs[0]();
    await q(
      "insert into audit(id,uid,actor,action,reason,changes) values($1,$2,$3,$4,$5,$6)",
      [
        op,
        user.id,
        actor || null,
        action,
        fields.motivo || fields.concepto || action,
        JSON.stringify(
          changes.filter(
            (x) =>
              !["Aviso", "Chat"].includes(x.created?.kind) &&
              !x.after?.data?.members,
          ),
        ),
      ],
    );
    return success();
  });
}
