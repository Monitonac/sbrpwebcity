import { check, avatar, birth, id, money, personal } from "./core.js";
import { internal } from "./roles.js";
export async function administration(c) {
  const {
    user,
    actor,
    can,
    form,
    section,
    accounts,
    account,
    character,
    add,
    note,
    list,
    record,
    update,
    move,
    create,
    q,
    cfg,
    action,
  } = c;
  if (!can(...internal)) return;
  const app = "Administración";
  const command = (key, label, spec, fn) => form(app, key, label, spec, fn);
  if (can("sistemas", "personajes")) {
    const users = await q("select id,name,blocked,extra from users");
    section(
      app,
      "Usuarios de Discord",
      users.map((u) => ({
        title: u.name,
        id: u.id,
        bloqueado: u.blocked,
        delegaciones: u.extra,
      })),
    );
    const other = (n) =>
      check(
        users.find((u) => u.id === n && u.id !== user.id),
        "Selecciona otra cuenta",
      );
    if (can("general")) {
      command(
        "rights",
        "Delegar función administrativa",
        "discord,función:" +
          internal.join("|") +
          ",acción:Añadir|Revocar,motivo",
        (f) => {
          const u = other(f.discord);
          return update("users", u, {
            extra:
              f.acción === "Añadir"
                ? [...new Set([...u.extra, f.función])]
                : u.extra.filter((r) => r !== f.función),
          });
        },
      );
      command(
        "block",
        "Bloquear o desbloquear usuario",
        "discord,estado:Bloquear|Desbloquear,motivo",
        async (f) => {
          const u = other(f.discord);
          await update("users", u, { blocked: f.estado === "Bloquear" });
          await q("delete from sessions where uid=$1", [u.id]);
        },
      );
    }
    if (can("personajes")) {
      section(
        app,
        "Personajes",
        accounts
          .filter((a) => a.uid)
          .map((a) => ({
            id: a.id,
            title: a.name,
            discord: a.uid,
            activo: a.active,
            data: a.data,
          })),
      );
      command(
        "new",
        "Alta de personaje",
        "discord," + personal + ",motivo",
        (f) => {
          check(
            users.some((u) => u.id === f.discord),
            "Usuario no registrado",
          );
          const { discord, motivo, ...data } = f;
          return create(data, discord);
        },
      );
      command(
        "edit",
        "Rectificar identidad",
        "cuenta,nombre,nacimiento:date,nacionalidad,motivo",
        (f) => {
          const a = character(f.cuenta);
          birth(f.nacimiento);
          const { cuenta, motivo, ...data } = f;
          return update("accounts", a, {
            name: f.nombre,
            data: { ...a.data, ...data },
          });
        },
      );
      command("archive", "Archivar personaje", "cuenta,motivo", async (f) => {
        const a = character(f.cuenta);
        check(
          a.id !== actor &&
            !a.balance &&
            !a.cash &&
            !accounts.some((x) => x.owner === a.id) &&
            !(
              await q(
                "select id from records where (a=$1 or b=$1 or data->'members' @> $2::jsonb) and kind<>'Aviso' limit 1",
                [a.id, JSON.stringify([a.id])],
              )
            ).length,
          "Solo personajes sin saldo, vínculos ni expedientes",
        );
        await update("accounts", a, { active: false });
      });
    }
  }
  if (can("sistemas")) {
    command(
      "maintenance",
      cfg.maintenance ? "Salir de mantenimiento" : "Activar mantenimiento",
      "motivo",
      () => update("control", cfg, { maintenance: !cfg.maintenance }),
    );
    command("notify", "Enviar aviso", "cuenta,mensaje:text", (f) =>
      note(character(f.cuenta).id, f.mensaje, app),
    );
  }
  if (can("economía")) {
    section(
      app,
      "Cuentas",
      accounts.map((a) => ({
        id: a.id,
        title: a.name,
        kind: a.kind,
        amount: a.balance,
        congelada: a.frozen,
      })),
    );
    command(
      "adjust",
      "Ajustar saldo",
      "cuenta,operación:Abono|Cargo,importe,motivo",
      (f) => {
        const a = account(f.cuenta),
          credit = f.operación === "Abono";
        check(
          !["Estado", "Organismo"].includes(a.kind) || can("gobierno"),
          "Las cuentas públicas requieren Gobierno",
        );
        return move(
          credit ? null : a.id,
          credit ? a.id : null,
          money(f.importe),
          "Ajuste · " + f.motivo,
        );
      },
    );
    command(
      "freeze",
      "Congelar o desbloquear",
      "cuenta,estado:Congelar|Descongelar,motivo",
      (f) => {
        const a = account(f.cuenta);
        check(
          !["Estado", "Organismo"].includes(a.kind) || can("gobierno"),
          "Las cuentas públicas requieren Gobierno",
        );
        return update("accounts", a, { frozen: f.estado === "Congelar" });
      },
    );
    command("debt", "Crear deuda", "cuenta,acreedor,importe,motivo", (f) => {
      const a = account(f.cuenta),
        b = account(f.acreedor);
      check(a !== b);
      return add("Deuda", a.id, f.motivo, {
        amount: money(f.importe),
        b: b.id,
        status: "Pendiente",
      });
    });
    command("tax", "Impuesto sobre ventas", "porcentaje,motivo", (f) => {
      check(
        /^([0-9]{1,2}|100)$/.test(f.porcentaje),
        "Se espera un entero de 0 a 100",
      );
      return update("control", cfg, { tax: +f.porcentaje });
    });
    command(
      "home",
      "Crear vivienda",
      "nombre,dirección,imagen?,descripción:text,características,precio",
      (f) =>
        add("Vivienda", 1, f.nombre, {
          amount: money(f.precio),
          status: "Disponible",
          data: {
            dirección: f.dirección,
            imagen: avatar(f.imagen),
            descripción: f.descripción,
            características: f.características,
          },
        }),
    );
    command(
      "product",
      "Crear producto",
      "nombre,categoría,imagen?,descripción:text,precio,stock,vendedor",
      (f) => {
        const a = account(f.vendedor);
        check(a.id === 1 || a.kind === "Empresa");
        return add("Producto", a.id, f.nombre, {
          amount: money(f.precio),
          data: {
            imagen: avatar(f.imagen),
            categoría: f.categoría,
            descripción: f.descripción,
            stock: id(f.stock),
          },
        });
      },
    );
    command("permit", "Crear licencia", "nombre,precio,días?", (f) => {
      const days = f.días ? id(f.días) : 0;
      check(days <= 36500);
      return add("Permiso", 1, f.nombre, {
        amount: money(f.precio),
        data: { días: days },
      });
    });
    section(app, "Catálogo", list("Vivienda", "Producto", "Permiso"));
    command(
      "price",
      "Modificar catálogo",
      "registro,nombre,precio,stock?,motivo",
      (f) => {
        const r = record(f.registro, "Producto", "Permiso", "Vivienda");
        check(!["Embargada", "Retirada"].includes(r.status));
        return update("records", r, {
          title: f.nombre,
          amount: money(f.precio),
          data:
            r.kind === "Producto" && f.stock
              ? { ...r.data, stock: id(f.stock) }
              : r.data,
        });
      },
    );
    command("remove", "Retirar del catálogo", "registro,motivo", (f) => {
      const r = record(f.registro, "Producto", "Permiso", "Vivienda");
      check(r.kind !== "Vivienda" || r.a === 1);
      return update("records", r, { status: "Retirada" });
    });
    command(
      "title",
      "Gestionar vivienda",
      "registro,estado:Disponible|Reservada|Comprada,titular?,motivo",
      (f) => {
        const r = record(f.registro, "Vivienda");
        check(r.status !== "Embargada", "Requiere levantamiento judicial");
        const a = f.estado === "Comprada" ? character(f.titular) : account(1);
        return update("records", r, {
          status: f.estado,
          a: a.id,
          data: { ...r.data, historial: [...(r.data.historial || []), a.name] },
        });
      },
    );
  }
  if (can("gobierno")) {
    const manage = (a) => a.kind === "Organismo" && can("gobierno");
    section(
      app,
      "Entidades",
      accounts.filter(manage).map((a) => ({
        title: a.name,
        id: a.id,
        responsable: a.owner,
        kind: a.kind,
      })),
    );
    command(
      "entity",
      "Editar entidad",
      "cuenta,nombre,responsable,motivo",
      (f) => {
        const a = account(f.cuenta);
        check(manage(a) && !a.frozen);
        return update("accounts", a, {
          name: f.nombre,
          owner: character(f.responsable).id,
        });
      },
    );
  }
  if (can("auditor") && !action) {
    const rows = await q("select * from audit order by created desc limit 250");
    section(
      app,
      "Últimas operaciones",
      rows.map((r) => ({
        title: r.action,
        id: r.id,
        created: r.created,
        usuario: r.uid,
        personaje: r.actor,
        motivo: r.reason,
        cambios: r.changes,
      })),
      "ledger",
    );
  }
}
