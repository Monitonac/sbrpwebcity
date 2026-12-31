import { check, id, money, today } from "./core.js";
export function institutions(c) {
  const {
    me,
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
    open,
  } = c;
  const police = can("policía"),
    judge = can("justicia"),
    gov = can("gobierno");
  const foreign = (a) =>
    ![
      "es",
      "esp",
      "espana",
      "espanola",
      "espanol",
      "spain",
      "spanish",
    ].includes(
      a.data.nacionalidad
        .trim()
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
    );
  const passport = (a) => ({
    title: "Pasaporte IC · " + a.name,
    kind: "Documento IC",
    número: "P-" + a.data.dni,
    origen: a.data.nacionalidad,
    empadronamiento: a.data.padrón || "Sin registrar",
    situación: a.data.residencia || "Pendiente de revisión",
    imagen: a.data.foto,
  });
  if (foreign(me)) {
    section("Perfil", "Pasaporte y residencia", [passport(me)], "passport");
    form(
      "Perfil",
      "register",
      "Solicitar empadronamiento",
      "municipio",
      async (f) => {
        check(
          !list("Padrón").some(
            (x) => x.a === actor && x.status === "Pendiente",
          ),
          "Ya hay una solicitud pendiente",
        );
        await add("Padrón", actor, f.municipio, { status: "Pendiente" });
      },
    );
  }
  if (gov) {
    section("Gobierno", "Padrón", list("Padrón"));
    for (const r of list("Padrón").filter((x) => x.status === "Pendiente"))
      form(
        "Gobierno",
        "visa" + r.id,
        "Resolver solicitud",
        "situación:Regulado|Visado temporal|Denegado,motivo",
        async (f) => {
          const a = character(r.a);
          await update("accounts", a, {
            data: {
              ...a.data,
              residencia: f.situación,
              padrón: f.situación === "Denegado" ? "Sin registrar" : r.title,
            },
          });
          await update("records", r, {
            status: f.situación,
            data: { motivo: f.motivo },
          });
          await note(r.a, "Residencia · " + f.situación, "Perfil");
        },
        r.id,
      );
  }
  const people = accounts
    .filter((a) => a.uid && a.active)
    .map((a) => ({
      id: a.id,
      title: a.name,
      data: {
        imagen: a.data.foto,
        ...(foreign(a)
          ? {
              pasaporte: "P-" + a.data.dni,
              empadronamiento: a.data.padrón || "Sin registrar",
              residencia: a.data.residencia || "Pendiente de revisión",
            }
          : {}),
      },
      dni: a.data.dni,
      dirección: a.data.dirección,
      nacimiento: a.data.nacimiento,
      nacionalidad: a.data.nacionalidad,
    }));
  const actions = [
    "Detención",
    "Antecedente",
    "Informe",
    "Denuncia",
    "Multa",
    "Intervención",
    "Expediente policial",
  ];
  const orders = [
    "Sentencia",
    "Resolución",
    "Citación",
    "Orden de detención",
    "Orden de registro",
  ];
  const rules = list("Norma IC").filter((r) => r.status !== "Retirada");
  const pending = list("Orden de detención", "Orden de registro").filter((r) =>
    ["Activo", "Pendiente"].includes(r.status),
  );
  if (gov || judge || can("general")) {
    const app = gov ? "Gobierno" : judge ? "Justicia" : "Administración";
    section(app, "Código penal IC", rules);
    form(
      app,
      "law",
      "Añadir artículo IC",
      "artículo,título,importe,minutos",
      (f) => {
        check(
          !rules.some((r) => r.data.artículo === f.artículo),
          "Artículo duplicado",
        );
        check(/^\d{1,4}$/.test(f.minutos), "Minutos incorrectos");
        return add("Norma IC", 1, f.título, {
          amount: money(f.importe),
          data: { artículo: f.artículo, minutos: Number(f.minutos) },
          status: "Provisional",
        });
      },
    );
    for (const r of rules)
      form(
        app,
        "law" + r.id,
        "Editar artículo",
        "título,importe,minutos,estado:Provisional|Vigente|Retirada,motivo",
        (f) => {
          check(/^\d{1,4}$/.test(f.minutos), "Minutos incorrectos");
          return update("records", r, {
            title: f.título,
            amount: money(f.importe),
            status: f.estado,
            data: { ...r.data, minutos: Number(f.minutos) },
          });
        },
        r.id,
      );
  }
  if (police && c.forces.length) {
    section(
      "PDA",
      "Identificación profesional",
      c.forces.map((f) => ({
        title: f.force,
        placa: f.prefix + "-" + actor,
        permisos: "Consulta, registro, multas y cierre de actuaciones propias",
      })),
    );
    section("PDA", "Registro de ciudadanos", people);
    section("PDA", "Órdenes pendientes", pending);
    section("PDA", "Código penal IC", rules);
    section(
      "PDA",
      "Vehículos",
      list("Vehículo").map((r) => ({ ...r, propietario: account(r.a).name })),
    );
    section("PDA", "Licencias", list("Licencia"));
    section("PDA", "Multas", list("Multa"));
    section("PDA", "Detenciones", list("Detención"));
    section(
      "PDA",
      "Actuaciones y alertas",
      list(
        ...actions.filter((k) => !["Multa", "Detención"].includes(k)),
        "Embargo",
        "Sentencia",
      ),
    );
    for (const r of pending)
      form(
        "PDA",
        "execute" + r.id,
        "Ejecutar " + r.kind.toLowerCase(),
        (c.forces.length > 1
          ? "cuerpo:" + c.forces.map((f) => f.prefix).join("|") + ","
          : "") + "descripción:text",
        async (f) => {
          const force = check(
            c.forces.find((x) => x.prefix === (f.cuerpo || c.forces[0].prefix)),
          );
          const data = {
            agente: me.name,
            placa: force.prefix + "-" + actor,
            cuerpo: force.force,
            descripción: f.descripción,
          };
          await add(
            r.kind === "Orden de detención" ? "Detención" : "Intervención",
            r.a,
            r.title,
            { parent: r.id, b: actor, status: "Abierta", data },
          );
          await update("records", r, {
            status: "Ejecutada",
            data: { ...r.data, ...data },
          });
          await note(
            account(r.a).owner || r.a,
            "Orden ejecutada #" + r.id,
            "Perfil",
          );
        },
        r.id,
      );
    form(
      "PDA",
      "report",
      "Registrar actuación",
      (c.forces.length > 1
        ? "cuerpo:" + c.forces.map((f) => f.prefix).join("|") + ","
        : "") +
        "tipo:" +
        actions.join("|") +
        ",cuenta,motivo,descripción:text,importe?,artículos?",
      async (f) => {
        const force = check(
          c.forces.find((x) => x.prefix === (f.cuerpo || c.forces[0].prefix)),
        );
        const a = character(f.cuenta),
          fine = f.tipo === "Multa";
        const codes = f.artículos
          ? [...new Set(f.artículos.split(" ").map((n) => id(n)))].map((n) =>
              check(
                rules.find((x) => x.id === n),
                "Artículo retirado o inexistente",
              ),
            )
          : [];
        const charge = codes.reduce((s, x) => s + x.amount, 0);
        if (fine && codes.length)
          check(
            money(f.importe) === charge,
            "El importe debe coincidir con el código seleccionado",
          );
        const r = await add(f.tipo, a.id, f.motivo, {
          amount: fine ? money(f.importe) : 0,
          b: fine ? 1 : actor,
          status: fine ? "Pendiente" : "Abierta",
          data: {
            artículos: codes
              .map((r) => r.data.artículo + " · " + r.title)
              .join(", "),
            minutos:
              f.tipo === "Detención"
                ? codes.reduce((s, x) => s + x.data.minutos, 0)
                : undefined,
            agente: me.name,
            cuerpo: force.force,
            placa: force.prefix + "-" + actor,
            descripción: f.descripción,
          },
        });
        await note(a.id, f.tipo + " #" + r.id, "Perfil");
      },
    );
    for (const r of list(...actions).filter(
      (r) => r.status === "Abierta" && r.b === actor,
    ))
      form(
        "PDA",
        "close" + r.id,
        "Cerrar actuación",
        "motivo",
        (f) =>
          update("records", r, {
            status: "Cerrada",
            data: { ...r.data, cierre: f.motivo },
          }),
        r.id,
      );
  }
  if (judge) {
    section("Justicia", "Personas y empresas", [
      ...people,
      ...accounts
        .filter((a) => a.kind === "Empresa")
        .map((a) => ({ id: a.id, title: a.name, propietario: a.owner })),
    ]);
    section("Justicia", "Órdenes pendientes", pending);
    section("Justicia", "Sentencias", list("Sentencia"));
    for (const r of pending)
      form(
        "Justicia",
        "revoke" + r.id,
        "Revocar orden",
        "motivo",
        (f) =>
          update("records", r, {
            status: "Revocada",
            data: { ...r.data, revocación: f.motivo },
          }),
        r.id,
      );
    section(
      "Justicia",
      "Causas y resoluciones",
      list("Expediente", ...orders, "Embargo"),
    );
    section(
      "Justicia",
      "Documentación",
      list(...actions, "Licencia", "Vivienda"),
    );
    form(
      "Justicia",
      "case",
      "Abrir expediente",
      "cuenta,motivo,secretario?,abogado?,denunciante?,documentación:text",
      async (f) => {
        const a = account(f.cuenta);
        check(a.uid || a.kind === "Empresa");
        await add("Expediente", a.id, f.motivo, {
          b: actor,
          status: "Abierto",
          data: { ...f, juez: me.name },
        });
        await note(a.owner || a.id, "Apertura · " + f.motivo, "Perfil");
      },
    );
    for (const r of list("Expediente").filter((r) => r.status === "Abierto")) {
      const a = account(r.a);
      form(
        "Justicia",
        "order" + r.id,
        "Dictar orden",
        "tipo:" + orders.join("|") + "|Cerrar caso,motivo,documento:text",
        async (f) => {
          if (f.tipo === "Cerrar caso")
            await update("records", r, { status: "Cerrado" });
          await add(
            f.tipo === "Cerrar caso" ? "Resolución" : f.tipo,
            r.a,
            f.motivo,
            {
              parent: r.id,
              b: actor,
              status: f.tipo.startsWith("Orden") ? "Pendiente" : "Emitida",
              data: { juez: me.name, documento: f.documento },
            },
          );
          await note(a.owner || a.id, f.tipo + " · " + f.motivo, "Perfil");
        },
        r.id,
      );
      form(
        "Justicia",
        "hold" + r.id,
        "Ordenar embargo",
        "tipo:Parcial|Total|Vivienda,importe?,vivienda?,motivo",
        async (f) => {
          let parent = null;
          if (f.tipo === "Vivienda") {
            const h = record(f.vivienda, "Vivienda");
            check(
              h.a === a.id && h.status !== "Embargada",
              "Titularidad incorrecta o embargo vigente",
            );
            parent = h.id;
            await update("records", h, { status: "Embargada" });
          }
          await add("Embargo", a.id, f.motivo, {
            b: actor,
            parent,
            amount: f.tipo === "Parcial" ? money(f.importe) : 0,
            data: { juez: me.name, expediente: r.id, tipo: f.tipo },
          });
          await note(a.owner || a.id, "Embargo · " + f.motivo, "Banco");
        },
        r.id,
      );
    }
    for (const r of list("Embargo").filter((r) => r.status === "Activo"))
      form(
        "Justicia",
        "release" + r.id,
        "Levantar embargo",
        "motivo",
        async (f) => {
          if (r.parent)
            await update("records", record(r.parent, "Vivienda"), {
              status: "Comprada",
            });
          await update("records", r, {
            status: "Levantado",
            data: { ...r.data, levantamiento: f.motivo, autor: me.name },
          });
          await note(
            account(r.a).owner || r.a,
            "Embargo levantado #" + r.id,
            "Banco",
          );
        },
        r.id,
      );
  }
  if (judge || can("personajes")) {
    const app = judge ? "Justicia" : "Administración";
    if (!judge) section(app, "Licencias", list("Licencia"));
    for (const r of list("Licencia"))
      form(
        app,
        "license" + r.id,
        "Cambiar licencia",
        "estado:Suspendida|Retirada|Válida,motivo,caducidad?:date",
        async (f) => {
          await update("records", r, {
            status: f.estado,
            data: {
              ...r.data,
              caducidad: f.caducidad || r.data.caducidad || "",
              motivo: f.motivo,
            },
          });
          await note(r.a, "Licencia · " + f.estado, "Licencias");
        },
        r.id,
      );
  }
  const agencies = accounts.filter((a) => a.kind === "Organismo");
  if (gov) {
    section("Gobierno", "Presupuestos", list("Presupuesto"));
    section("Gobierno", "Publicaciones", list("BOE"));
    form(
      "Gobierno",
      "invest",
      "Invertir o transferir",
      "destino,importe,concepto,detalles?:text",
      async (f) => {
        const to = account(f.destino);
        await move(1, to.id, money(f.importe), "Inversión · " + f.concepto);
        await add("Inversión", to.id, f.concepto, {
          amount: money(f.importe),
          b: 1,
          data: { detalles: f.detalles, autor: me.name },
        });
      },
    );
    for (const a of agencies) {
      form(
        "Gobierno",
        "allocate" + a.id,
        "Asignar presupuesto",
        "periodicidad:Mensual|Anual,periodo,importe,concepto,detalles?:text",
        async (f) => {
          const amount = money(f.importe);
          await move(
            1,
            a.id,
            amount,
            "Presupuesto · " + a.name + " · " + f.concepto,
          );
          await add("Presupuesto", a.id, f.concepto, {
            amount,
            b: 1,
            data: { ...f, organismo: a.name },
          });
        },
        "org" + a.id,
      );
      form(
        "Gobierno",
        "return" + a.id,
        "Devolver a Tesorería",
        "importe,concepto,detalles?:text",
        (f) =>
          move(
            a.id,
            1,
            money(f.importe),
            "Reintegro · " + f.concepto + " " + f.detalles,
          ),
        "org" + a.id,
      );
    }
    form("Gobierno", "agency", "Crear organismo", "nombre,responsable", (f) =>
      open("Organismo", f.nombre, character(f.responsable).id),
    );
    form(
      "Gobierno",
      "appoint",
      "Nombrar responsable",
      "organismo,responsable,motivo",
      (f) => {
        const a = account(f.organismo);
        check(a.kind === "Organismo");
        return update("accounts", a, { owner: character(f.responsable).id });
      },
    );
    form(
      "Gobierno",
      "budget",
      "Dotar presupuesto",
      "organismo,periodicidad:Mensual|Anual,periodo,importe,motivo",
      async (f) => {
        const a = account(f.organismo),
          v = money(f.importe);
        check(a.kind === "Organismo");
        await move(1, a.id, v, "Presupuesto " + f.periodo);
        await add("Presupuesto", a.id, f.motivo, {
          amount: v,
          b: 1,
          data: { periodo: f.periodo, periodicidad: f.periodicidad },
        });
      },
    );
    for (const dest of ["Gobierno", "Boletín"])
      form(
        dest,
        "publish",
        "Publicar en el boletín",
        "tipo:Ley|Decreto|Resolución|Nombramiento|Convocatoria|Comunicado|Anuncio,organismo,título,texto:text,vigencia?:date",
        async (f) => {
          const a = account(f.organismo);
          check(a.kind === "Organismo" || a.id === 1);
          await add("BOE", a.id, f.título, {
            b: actor,
            status: "Publicado",
            data: {
              tipo: f.tipo,
              emisor: a.name,
              texto: f.texto,
              vigencia: f.vigencia || today(),
            },
          });
          for (const p of people)
            await note(p.id, "Boletín · " + f.título, "Boletín");
        },
      );
  }
  const managed = gov ? agencies : [];
  if (gov || managed.length)
    section(
      "Gobierno",
      "Organismos",
      managed.map((a) => ({
        title: a.name,
        id: a.id,
        kind: "Organismo",
        responsable: a.owner,
        amount: a.balance,
      })),
    );
  for (const a of managed)
    form(
      "Gobierno",
      "spend" + a.id,
      "Aprobar gasto · " + a.name,
      "destino,importe,tipo:Nómina pública|Subvención|Contrato|Inversión|Gasto,motivo",
      (f) =>
        move(a.id, id(f.destino), money(f.importe), f.tipo + " · " + f.motivo),
      "org" + a.id,
    );
  section("Boletín", "Diario oficial de Barcelona", list("BOE"), "journal");
}
