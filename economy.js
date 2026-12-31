import { check, id, money, euros } from "./core.js";
export async function economy(c) {
  const {
    actor,
    me,
    can,
    account,
    accounts,
    form,
    section,
    move,
    owns,
    held,
    update,
    list,
    open,
    add,
    note,
    character,
    cfg,
    q,
    action,
  } = c;
  const owned = accounts.filter((a) => owns(a) && a.active);
  const movements = action
    ? []
    : await q("select * from movements order by id desc");
  const statement = (a) =>
    movements
      .filter((m) => m.src === a.id || m.dst === a.id)
      .map((m) => ({
        id: m.id,
        title: m.title,
        created: m.created,
        amount: +m.amount * (m.src === a.id ? -1 : 1),
        origen: m.src,
        destino: m.dst,
        recibo: m.op,
      }));
  const summary = (a) => ({
    title: a.name,
    kind: "Cuenta",
    id: a.id,
    amount: a.balance,
    disponible: euros(a.balance - held(a)),
    bloqueado: euros(held(a)),
    ...(a.uid
      ? { efectivo: euros(a.cash), tarjeta: a.data.card || "Sin emitir" }
      : {}),
  });
  section("Banco", "Cuentas", owned.map(summary), "balance");
  for (const a of owned) {
    const n = a.id;
    form(
      "Banco",
      "transfer" + n,
      "Transferir desde #" + n,
      "destino,importe,concepto",
      (f) => move(n, id(f.destino), money(f.importe), f.concepto),
      "cuenta" + n,
    );
    if (a === me) {
      for (const deposit of [true, false]) {
        const label = deposit ? "Ingresar" : "Retirar";
        form(
          "Banco",
          label,
          label,
          "importe,concepto?,detalles?:text",
          async (f) => {
            const v = money(f.importe);
            check(
              !me.frozen && (!deposit || me.cash >= v),
              "Efectivo insuficiente o bloqueo",
            );
            await move(
              deposit ? null : n,
              deposit ? n : null,
              v,
              label +
                " efectivo · " +
                (f.concepto || "Caja") +
                " " +
                f.detalles,
            );
            await update("accounts", me, {
              cash: me.cash + (deposit ? -v : v),
            });
          },
          "cuenta" + n,
        );
      }
      form(
        "Banco",
        "card",
        !a.data.card
          ? "Emitir tarjeta"
          : a.data.card === "Activa"
            ? "Bloquear tarjeta"
            : "Activar tarjeta",
        "",
        () =>
          update("accounts", a, {
            data: {
              ...a.data,
              card: a.data.card === "Activa" ? "Bloqueada" : "Activa",
            },
          }),
        "cuenta" + n,
      );
    } else {
      const statementRows = statement(a);
      section("Empresas", a.name + " · #" + n, [
        {
          ...summary(a),
          actividad: a.data.actividad,
          imagen: a.data.imagen,
          flujo: euros(statementRows.reduce((s, m) => s + m.amount, 0)),
        },
        ...statementRows,
      ]);
      form(
        "Empresas",
        "hire" + n,
        "Contratar · " + a.name,
        "cuenta,puesto,salario,concepto?",
        async (f) => {
          const employee = character(f.cuenta);
          check(
            !list("Contrato").some(
              (r) => r.a === employee.id && r.b === n && r.status === "Activo",
            ),
            "Ya tiene contrato",
          );
          await add("Contrato", employee.id, f.puesto, {
            b: n,
            amount: money(f.salario),
            data: { empresa: a.name, concepto: f.concepto || f.puesto },
          });
          await note(employee.id, "Contrato · " + a.name, "Empleo");
        },
      );
      form(
        "Empresas",
        "bill" + n,
        "Facturar · " + a.name,
        "cuenta,importe,concepto",
        (f) =>
          add("Factura", account(f.cuenta).id, f.concepto, {
            amount: money(f.importe),
            b: n,
            status: "Pendiente",
          }),
      );
      form(
        "Empresas",
        "expense" + n,
        "Gasto · " + a.name,
        "destino,importe,concepto",
        (f) =>
          move(n, id(f.destino), money(f.importe), "Gasto · " + f.concepto),
      );
    }
    section("Banco", "Movimientos · " + a.name, statement(a), "ledger");
  }
  form(
    "Empresas",
    "open",
    "Solicitar empresa",
    "nombre,actividad,imagen?",
    async (f) => {
      check(
        !accounts.some((a) => a.name.toLowerCase() === f.nombre.toLowerCase()),
        "Nombre ocupado",
      );
      const { avatar } = await import("./core.js");
      check(
        !list("Solicitud empresarial").some(
          (r) =>
            r.status === "Pendiente" &&
            r.title.toLowerCase() === f.nombre.toLowerCase(),
        ),
        "Solicitud pendiente",
      );
      await add("Solicitud empresarial", actor, f.nombre, {
        status: "Pendiente",
        data: {
          actividad: f.actividad,
          imagen: avatar(f.imagen),
        },
      });
    },
  );
  const manager = can("dirección empresarial");
  const requests = list("Solicitud empresarial");
  section(
    "Empresas",
    "Solicitudes",
    requests.filter((r) => manager || r.a === actor),
  );
  if (manager) {
    section(
      "Empresas",
      "Registro de empresas",
      accounts
        .filter((a) => a.kind === "Empresa")
        .map((a) => ({
          id: a.id,
          title: a.name,
          kind: "Empresa",
          responsable: a.owner,
          actividad: a.data.actividad,
        })),
    );
    form(
      "Empresas",
      "manage",
      "Modificar empresa",
      "empresa,nombre,responsable,actividad,motivo",
      (f) => {
        const a = account(f.empresa);
        check(a.kind === "Empresa");
        return update("accounts", a, {
          name: f.nombre,
          owner: character(f.responsable).id,
          data: { ...a.data, actividad: f.actividad },
        });
      },
    );
    for (const r of requests.filter((r) => r.status === "Pendiente"))
      form(
        "Empresas",
        "review" + r.id,
        "Resolver solicitud",
        "decisión:Admitir|Denegar,motivo",
        async (f) => {
          if (f.decisión === "Admitir") {
            check(
              !accounts.some(
                (a) =>
                  a.kind === "Empresa" &&
                  a.name.toLowerCase() === r.title.toLowerCase(),
              ),
              "Nombre ocupado",
            );
            await open("Empresa", r.title, r.a, r.data);
          }
          await update("records", r, {
            status: f.decisión === "Admitir" ? "Admitida" : "Denegada",
            data: { ...r.data, resolución: f.motivo },
          });
          await note(
            r.a,
            "Empresa · " + r.title + " · " + r.status,
            "Empresas",
          );
        },
        r.id,
      );
  }
  const contracts = list("Contrato");
  section(
    "Empleo",
    "Empleos actuales",
    contracts.filter((r) => r.a === actor && r.status === "Activo"),
  );
  form(
    "Empleo",
    "hire",
    "Contratar a un ciudadano",
    "cuenta,puesto,salario,concepto",
    async (f) => {
      const person = character(f.cuenta);
      check(
        person.id !== actor &&
          !contracts.some(
            (r) => r.b === actor && r.a === person.id && r.status === "Activo",
          ),
        "Contrato duplicado o titular incorrecto",
      );
      await add("Contrato", person.id, f.puesto, {
        b: actor,
        amount: money(f.salario),
        data: { empleador: me.name, concepto: f.concepto },
      });
      await note(person.id, "Contrato · " + f.concepto, "Empleo");
    },
  );
  section(
    "Empleo",
    "Mis contrataciones",
    contracts.filter((r) => r.b === actor),
  );
  for (const r of contracts.filter(
    (r) => r.a === actor && r.status === "Activo",
  ))
    form(
      "Empleo",
      "leave" + r.id,
      "Solicitar baja voluntaria",
      "motivo",
      (f) =>
        update("records", r, {
          status: "Baja",
          data: { ...r.data, motivo: f.motivo },
        }),
      r.id,
    );
  section(
    "Perfil",
    "Empleo actual",
    contracts.filter((r) => r.a === actor && r.status === "Activo"),
  );
  section(
    "Empleo",
    "Historial laboral",
    contracts.filter((r) => r.a === actor),
  );
  section(
    "Empleo",
    "Nóminas",
    statement(me).filter((m) => m.title.startsWith("Nómina")),
  );
  section(
    "Empresas",
    "Personal y facturación",
    list("Contrato", "Factura", "Impuesto").filter((r) =>
      owned.some((a) => a.kind === "Empresa" && (a.id === r.b || a.id === r.a)),
    ),
  );
  for (const r of contracts.filter(
    (r) => r.status === "Activo" && owns(account(r.b)),
  )) {
    const employerApp = r.b === actor ? "Empleo" : "Empresas";
    form(
      employerApp,
      "pay" + r.id,
      "Pagar nómina · " + euros(r.amount),
      "periodo",
      async (f) => {
        check(
          !list("Nómina").some(
            (x) => x.parent === r.id && x.title === f.periodo,
          ),
          "Periodo ya pagado",
        );
        await move(r.b, r.a, r.amount, "Nómina · " + f.periodo);
        await add("Nómina", r.a, f.periodo, {
          b: r.b,
          amount: r.amount,
          parent: r.id,
        });
      },
      r.id,
    );
    form(
      employerApp,
      "fire" + r.id,
      "Finalizar contrato",
      "motivo",
      (f) =>
        update("records", r, {
          status: "Finalizado",
          data: { ...r.data, motivo: f.motivo },
        }),
      r.id,
    );
    form(
      employerApp,
      "change" + r.id,
      "Modificar contrato",
      "puesto,salario",
      (f) =>
        update("records", r, { title: f.puesto, amount: money(f.salario) }),
      r.id,
    );
  }
  const debts = list("Multa", "Factura", "Deuda", "Impuesto", "Recargo");
  section(
    "Banco",
    "Pagos y obligaciones",
    debts.filter((r) => owned.some((a) => a.id === r.a)),
  );
  for (const r of debts.filter(
    (r) => owned.some((a) => a.id === r.a) && r.status === "Pendiente",
  )) {
    for (const app of [
      "Banco",
      ...(can("hacienda") && ["Impuesto", "Recargo"].includes(r.kind)
        ? ["Hacienda"]
        : []),
    ])
      form(
        app,
        "settle" + r.id,
        "Pagar " + r.kind + " · " + euros(r.amount),
        "importe?,concepto?,detalles?:text",
        async (f) => {
          if (f.importe)
            check(
              money(f.importe) === r.amount,
              "El importe debe coincidir con la deuda pendiente",
            );
          await move(
            r.a,
            r.b,
            r.amount,
            r.kind +
              " #" +
              r.id +
              " · " +
              (f.concepto || r.title) +
              " " +
              f.detalles,
          );
          await update("records", r, { status: "Pagada" });
        },
        r.id,
      );
  }
  section(
    "Banco",
    "Retenciones",
    list("Embargo").filter((r) => owned.some((a) => a.id === r.a)),
  );
  const tax = can("hacienda");
  section(
    tax ? "Hacienda" : "Banco",
    "Historial fiscal · ventas " + cfg.tax + "%",
    list(
      "Impuesto",
      "Inspección",
      "Declaración",
      "Recargo",
      "Reembolso",
    ).filter((r) => tax || owned.some((a) => a.id === r.a)),
  );
  for (const a of owned)
    form(
      tax ? "Hacienda" : "Banco",
      "declare" + a.id,
      "Declarar · " + a.name,
      "periodo,base,detalle:text",
      (f) =>
        add("Declaración", a.id, f.periodo, {
          amount: money(f.base),
          data: { detalle: f.detalle },
        }),
    );
  if (tax) {
    section(
      "Hacienda",
      "Contribuyentes",
      accounts.map((a) => ({ title: a.name, id: a.id, kind: a.kind })),
    );
    form(
      "Hacienda",
      "tax",
      "Liquidar o inspeccionar",
      "tipo:Impuesto|Recargo|Inspección,cuenta,importe?,motivo",
      async (f) => {
        const a = account(f.cuenta);
        await add(f.tipo, a.id, f.motivo, {
          amount: f.tipo === "Inspección" ? 0 : money(f.importe),
          b: 1,
          status: f.tipo === "Inspección" ? "Abierta" : "Pendiente",
        });
        if (a.owner || a.uid)
          await note(a.owner || a.id, f.tipo + " · " + f.motivo, "Hacienda");
      },
    );
    form(
      "Hacienda",
      "refund",
      "Reembolsar",
      "cuenta,importe,motivo",
      async (f) => {
        const a = account(f.cuenta),
          v = money(f.importe);
        await move(1, a.id, v, "Reembolso · " + f.motivo);
        await add("Reembolso", a.id, f.motivo, { amount: v, b: 1 });
      },
    );
  }
  if (can("gobierno")) {
    const state = account(1),
      rows = statement(state);
    const income = rows
        .filter((r) => r.title !== "Dotación inicial del Estado")
        .reduce((s, m) => s + Math.max(0, m.amount), 0),
      cost = rows.reduce((s, m) => s - Math.min(0, m.amount), 0);
    const agencies = accounts.filter((a) => a.kind === "Organismo");
    section(
      "Tesorería",
      "Posición del Estado",
      [
        {
          ...summary(state),
          ingresos: euros(income),
          gastos: euros(cost),
          resultado: euros(income - cost),
          comprometido: euros(agencies.reduce((s, a) => s + a.balance, 0)),
          deuda: euros(
            list("Deuda")
              .filter((r) => r.a === 1 && r.status === "Pendiente")
              .reduce((s, r) => s + r.amount, 0),
          ),
        },
        ...agencies.map(summary),
      ],
      "balance",
    );
    section("Tesorería", "Presupuestos", list("Presupuesto"));
    section(
      "Tesorería",
      "Diario público",
      [...rows, ...agencies.flatMap(statement)],
      "ledger",
    );
  }
}
