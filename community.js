import { check, id, money, avatar, euros, today } from "./core.js";
import { social } from "./social.js";
export async function community(c) {
  const {
    actor,
    me,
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
    owns,
    cfg,
    q,
    action,
  } = c;
  const sale = async (r, n, title) => {
    check(!me.data.card || me.data.card === "Activa", "Tarjeta bloqueada");
    const tax = r.a === 1 ? 0 : Math.floor((n * cfg.tax) / 100);
    if (n > tax) await move(actor, r.a, n - tax, title);
    if (tax) {
      await move(actor, 1, tax, "Impuesto · " + title);
      await add("Impuesto", actor, title, {
        b: 1,
        amount: tax,
        status: "Pagada",
      });
    }
  };
  const homes = list("Vivienda").filter((r) => r.status !== "Retirada");
  section(
    "Vivienda",
    "Mercado inmobiliario",
    homes.map((r) => ({ ...r, propietario: account(r.a).name })),
  );
  for (const r of homes) {
    if (["Disponible", "En venta"].includes(r.status) && r.a !== actor) {
      for (const marketApp of ["Vivienda", "Tienda"])
        form(
          marketApp,
          "buy" + r.id + "-" + r.amount + "-" + r.a,
          "Comprar · " + euros(r.amount),
          "",
          async () => {
            await sale(r, r.amount, "Vivienda #" + r.id);
            await update("records", r, {
              a: actor,
              status: "Comprada",
              data: {
                ...r.data,
                historial: [
                  ...(r.data.historial || []),
                  me.name + " · " + today(),
                ],
              },
            });
            await note(actor, "Vivienda adquirida · " + r.title, "Vivienda");
          },
          r.id,
        );
    }
    if (r.a === actor && r.status !== "Embargada") {
      form(
        "Vivienda",
        "sell" + r.id,
        "Poner en venta",
        "precio",
        (f) =>
          update("records", r, { amount: money(f.precio), status: "En venta" }),
        r.id,
      );
      if (r.status === "En venta")
        form(
          "Vivienda",
          "cancel" + r.id,
          "Retirar anuncio",
          "",
          () => update("records", r, { status: "Comprada" }),
          r.id,
        );
      form(
        "Vivienda",
        "give" + r.id,
        "Ceder propiedad",
        "destino,motivo",
        async (f) => {
          const a = character(f.destino);
          check(a.id !== actor);
          await update("records", r, {
            a: a.id,
            status: "Comprada",
            data: {
              ...r.data,
              historial: [
                ...(r.data.historial || []),
                a.name + " · " + today(),
              ],
            },
          });
          await note(a.id, r.title + " · Nueva propiedad", "Vivienda");
        },
        r.id,
      );
    }
  }
  for (const [kind, app] of [
    ["Producto", "Tienda"],
    ["Modelo", "Concesionario"],
    ["Permiso", "Licencias"],
  ]) {
    const offers = list(kind).filter((r) => r.status === "Activo");
    section(
      app,
      "Catálogo",
      offers.map((r) => ({ ...r, vendedor: account(r.a).name })),
    );
    const license = app === "Licencias";
    section(
      app,
      license
        ? "Mis licencias"
        : app === "Concesionario"
          ? "Mi garaje"
          : "Inventario",
      list(
        ...(license
          ? ["Licencia"]
          : app === "Concesionario"
            ? ["Vehículo"]
            : ["Vehículo", "Artículo"]),
      ).filter((r) => r.a === actor),
    );
    for (const r of offers) {
      if (
        license
          ? list("Licencia").some(
              (x) =>
                x.a === actor && x.parent === r.id && x.status !== "Caducada",
            )
          : r.data.stock <= 0
      )
        continue;
      form(
        app,
        "buy" + r.id + "-" + r.amount,
        (license ? "Solicitar · " : "Comprar · ") + euros(r.amount),
        "",
        async () => {
          await sale(r, r.amount, app + " · " + r.title);
          if (!license)
            await update("records", r, {
              data: { ...r.data, stock: r.data.stock - 1 },
            });
          const item = await add(
            license
              ? "Licencia"
              : r.data.categoría === "Vehículos"
                ? "Vehículo"
                : "Artículo",
            actor,
            r.title,
            {
              parent: r.id,
              amount: r.amount,
              status: license ? "Válida" : "Entregado",
              data: license
                ? {
                    caducidad: r.data.días
                      ? new Date(Date.now() + r.data.días * 86400000)
                          .toISOString()
                          .slice(0, 10)
                      : "",
                  }
                : { imagen: r.data.imagen },
            },
          );
          if (item.kind === "Vehículo")
            await update("records", item, {
              data: {
                ...item.data,
                matrícula: "BCN-" + String(item.id).padStart(5, "0"),
              },
            });
          await note(actor, r.title + " #" + item.id, app);
        },
        r.id,
      );
    }
  }
  section(
    "Tienda",
    "Viviendas",
    homes.filter(
      (h) => ["Disponible", "En venta"].includes(h.status) && h.a !== actor,
    ),
  );
  if (can("economía"))
    form(
      "Licencias",
      "create",
      "Crear licencia",
      "nombre,precio,días?",
      (f) => {
        check(
          !list("Permiso").some(
            (r) => r.title.toLowerCase() === f.nombre.toLowerCase(),
          ),
          "Licencia ya registrada",
        );
        const days = f.días ? id(f.días) : 0;
        check(days <= 36500);
        return add("Permiso", 1, f.nombre, {
          amount: money(f.precio),
          data: { días: days },
        });
      },
    );
  await social(c);
  market(c);
}
function market({
  actor,
  accounts,
  note,
  form,
  section,
  can,
  account,
  add,
  list,
  update,
  move,
  owns,
}) {
  const stocks = list("Cotización");
  const manager = can("dirección empresarial");
  const applications = list("Solicitud de cotización");
  section(
    "Bolsa",
    "Solicitudes de cotización",
    applications.filter((r) => manager || account(r.a).owner === actor),
  );
  for (const a of accounts.filter(
    (a) =>
      a.kind === "Empresa" &&
      owns(a) &&
      !stocks.some((s) => s.a === a.id) &&
      !applications.some((r) => r.a === a.id && r.status === "Pendiente"),
  )) {
    form(
      "Bolsa",
      "apply" + a.id,
      "Solicitar cotización · " + a.name,
      "motivo",
      (f) =>
        add("Solicitud de cotización", a.id, a.name, {
          status: "Pendiente",
          data: { motivo: f.motivo },
        }),
    );
  }
  if (manager) {
    for (const r of applications.filter((r) => r.status === "Pendiente"))
      form(
        "Bolsa",
        "reject" + r.id,
        "Denegar cotización",
        "motivo",
        async (f) => {
          await update("records", r, {
            status: "Denegada",
            data: { ...r.data, resolución: f.motivo },
          });
          await note(
            account(r.a).owner,
            "Cotización denegada · " + r.title,
            "Bolsa",
          );
        },
        r.id,
      );
  }
  if (manager)
    form(
      "Bolsa",
      "ipo",
      "Admitir empresa",
      "empresa,acciones,precio,variación",
      async (f) => {
        const a = account(f.empresa),
          total = id(f.acciones),
          step = money(f.variación);
        check(
          a.kind === "Empresa" &&
            !stocks.some((r) => r.a === a.id) &&
            total <= 1000000 &&
            step * total < 1e12,
          "Revisa el volumen y la empresa",
        );
        const base = money(f.precio);
        for (const r of applications.filter(
          (r) => r.a === a.id && r.status === "Pendiente",
        ))
          await update("records", r, { status: "Admitida" });
        await note(a.owner, "Cotización admitida · " + a.name, "Bolsa");
        return add("Cotización", a.id, a.name, {
          amount: base,
          data: { total, step, base, sold: 0, series: [base] },
        });
      },
    );
  const rows = [];
  for (const r of stocks) {
    const d = r.data,
      portfolio = list("Cartera").filter((x) => x.parent === r.id),
      mine = portfolio.find((x) => x.a === actor);
    const quote = (n) => d.base + n * d.step;
    const price = quote(d.sold),
      bid = quote(Math.max(0, d.sold - 1));
    rows.push({
      id: r.id,
      title: r.title,
      amount: price,
      disponibles: d.total - d.sold,
      capitalización: euros(price * d.total),
      acciones: mine?.data.units || 0,
      resultado: euros((mine?.data.units || 0) * bid - (mine?.amount || 0)),
      dividendos: euros(mine?.data.income || 0),
      data: { series: d.series },
    });
    for (const dir of [1, -1]) {
      if (dir === 1 ? d.sold >= d.total : !mine?.data.units) continue;
      const n = dir === 1 ? price : bid;
      form(
        "Bolsa",
        (dir === 1 ? "buy" : "sell") + r.id + "-" + n,
        (dir === 1 ? "Comprar 1 · " : "Vender 1 · ") + euros(n),
        "",
        async () => {
          const p =
            mine ||
            (await add("Cartera", actor, r.title, {
              parent: r.id,
              data: { units: 0, income: 0 },
            }));
          await move(
            dir === 1 ? actor : r.a,
            dir === 1 ? r.a : actor,
            n,
            "Acción · " + r.title,
          );
          await update("records", p, {
            amount: p.amount + n * dir,
            data: { ...p.data, units: p.data.units + dir },
          });
          await update("records", r, {
            amount: quote(d.sold + dir),
            data: {
              ...d,
              sold: d.sold + dir,
              series: [...d.series, quote(d.sold + dir)].slice(-100),
            },
          });
        },
        r.id,
      );
    }
    if (owns(account(r.a)) && d.sold)
      form(
        "Bolsa",
        "div" + r.id,
        "Distribuir dividendos",
        "por acción",
        async (f) => {
          for (const p of portfolio.filter((x) => x.data.units)) {
            const v = money(f["por acción"]) * p.data.units;
            await move(r.a, p.a, v, "Dividendos · " + r.title);
            await update("records", p, {
              data: { ...p.data, income: p.data.income + v },
            });
          }
        },
        r.id,
      );
  }
  section("Bolsa", "Mercado · precio de compra", rows);
}
