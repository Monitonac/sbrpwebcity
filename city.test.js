import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { local, city } from "../server/database.js";
import { run } from "../server/core.js";
const db = await local();
await db.exec(readFileSync("schema.sql", "utf8"));
await city(db, (q) =>
  q("insert into users(id,name) values('A','A'),('B','B')"),
);
const call = (
  actor,
  action,
  fields = {},
  uid = actor === 3 ? "B" : "A",
  op = randomUUID(),
) =>
  run(
    db,
    {
      uid,
      roles:
        uid === "A"
          ? [
              "general",
              "justicia",
              "gobierno",
              "hacienda",
              "policía",
              "dirección empresarial",
            ]
          : [],
      forces: uid === "A" ? [{ force: "Mossos d'Esquadra", prefix: "ME" }] : [],
    },
    { actor, action, fields, op },
  );
import sharp from "sharp";
const photo =
  "data:image/jpeg;base64," +
  (await sharp("public/sbrp.png").resize(96, 96).jpeg().toBuffer()).toString(
    "base64",
  );
const person = (nombre) => ({
  nombre,
  nacimiento: "1998-06-08",
  nacionalidad: "ES",
  plaza: "1",
  foto: photo,
});
test("Dos personajes y aislamiento", async () => {
  for (const [u, plaza] of [
    ["A", "2"],
    ["B", "1"],
    ["A", "1"],
  ])
    await call(0, "Inicio/new", { ...person(u), plaza }, u);
  await assert.rejects(call(0, "Inicio/new", person("otro")));
  await assert.rejects(call(2, undefined, {}, "B"));
  assert.equal((await call(4)).mine.length, 2);
});
test.after(() => db.close());
const balance = async (n) =>
  Number(
    (
      await city(db, (q) => q("select balance from accounts where id=$1", [n]))
    )[0].balance,
  );
test("Contabilidad, reintento, aislamiento y nómina", async () => {
  await city(db, (q) => q("update accounts set balance=100000 where id=2"));
  const op = randomUUID(),
    send = () =>
      call(
        2,
        "Banco/transfer2",
        { destino: "3", importe: "100", concepto: "Pago" },
        "A",
        op,
      );
  await Promise.all([send(), send()]);
  assert.equal(await balance(3), 10000);
  await assert.rejects(
    call(3, "Banco/transfer2", {
      destino: "3",
      importe: "50",
      concepto: "Falso",
    }),
  );
  await assert.rejects(
    call(3, "Banco/transfer3", {
      destino: "2",
      importe: "-1",
      concepto: "Falso",
    }),
  );
  await call(2, "Empresas/open", { nombre: "Taller", actividad: "Motor" });
  const req = (
    await city(db, (q) =>
      q("select id from records where kind='Solicitud empresarial'"),
    )
  )[0];
  await call(2, "Empresas/review" + req.id, {
    decisión: "Admitir",
    motivo: "Prueba",
  });
  await call(2, "Banco/transfer2", {
    destino: "5",
    importe: "100",
    concepto: "Capital",
  });
  await call(2, "Empresas/hire5", {
    cuenta: "3",
    puesto: "Mecánico",
    salario: "10",
  });
  const r = (await call(3)).sections.find(
    (x) => x.title === "Historial laboral",
  ).rows[0];
  await call(2, "Empresas/pay" + r.id, { periodo: "Enero" });
  await assert.rejects(call(2, "Empresas/pay" + r.id, { periodo: "Enero" }));
  assert.equal(await balance(3), 11000);
  await call(2, "Hacienda/tax", {
    tipo: "Impuesto",
    cuenta: "3",
    importe: "10",
    motivo: "IVA",
  });
  const tax = (await call(3)).sections.find((x) =>
    x.title.startsWith("Historial fiscal"),
  ).rows[0];
  await call(3, "Banco/settle" + tax.id);
  assert.equal(await balance(1), 1000);
});
const latest = async (kind) =>
  (
    await city(db, (q) =>
      q("select * from records where kind=$1 order by id desc", [kind]),
    )
  )[0];
test("Multas, órdenes, embargo y gobierno", async () => {
  const report = {
    tipo: "Multa",
    cuenta: "3",
    motivo: "Tráfico",
    descripción: "Control",
    importe: "5",
  };
  await assert.rejects(call(3, "PDA/report", report));
  await call(2, "PDA/report", report);
  await call(3, "Banco/settle" + (await latest("Multa")).id);
  assert.equal((await latest("Multa")).status, "Pagada");
  await call(2, "Justicia/case", {
    cuenta: "3",
    motivo: "Caso",
    documentación: "Prueba",
  });
  await call(2, "Justicia/hold" + (await latest("Expediente")).id, {
    tipo: "Parcial",
    importe: "90",
    motivo: "Retención",
  });
  await assert.rejects(call(3, "Banco/Retirar", { importe: "6" }));
  assert.equal(await balance(3), 9500);
  await call(2, "Justicia/release" + (await latest("Embargo")).id, {
    motivo: "Fin",
  });
  await call(3, "Banco/Retirar", { importe: "6" });
  await call(3, "Banco/Ingresar", { importe: "6" });
  await call(2, "Gobierno/agency", { nombre: "Ciudad", responsable: "2" });
  await call(2, "Gobierno/budget", {
    organismo: "6",
    periodicidad: "Anual",
    periodo: "2026",
    importe: "5",
    motivo: "Cultura",
  });
  await call(2, "Gobierno/publish", {
    organismo: "6",
    tipo: "Ley",
    título: "Cultura",
    texto: "Aprobado",
  });
  assert.equal(
    (await call(3)).sections.find((x) => x.app === "Boletín").rows.length,
    1,
  );
});
test("Compra concurrente, licencias, privacidad y mercado", async () => {
  await city(db, (q) =>
    q(
      "insert into records(kind,a,title,status,amount) values('Vivienda',1,'Piso','Disponible',1000),('Permiso',1,'Conducción','Activo',500)",
    ),
  );
  const h = await latest("Vivienda"),
    buy = (n) => call(n, "Vivienda/buy" + h.id + "-1000-1");
  const results = await Promise.allSettled([buy(2), buy(3)]);
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  await call(3, "Licencias/buy" + (await latest("Permiso")).id + "-500");
  const l = await latest("Licencia");
  await call(2, "Justicia/license" + l.id, {
    estado: "Suspendida",
    motivo: "Control",
  });
  assert.equal((await latest("Licencia")).status, "Suspendida");
  await call(3, "Telegram/register", {
    usuario: "vecino",
    contraseña: "clave-local-de-pruebas",
  });
  await call(3, "Telegram/publish", {
    título: "Noticias",
    descripción: "Prueba pública",
    imagen: photo,
  });
  assert.match(JSON.stringify(await call(4)), /Prueba pública/);
  assert.doesNotMatch(JSON.stringify(await call(2)), /clave-local-de-pruebas/);
  await call(3, "Telegram/lock");
  await assert.rejects(
    call(3, "Telegram/publish", { título: "X", descripción: "Y" }),
  );
  await call(3, "Telegram/login", {
    usuario: "vecino",
    contraseña: "clave-local-de-pruebas",
  });
  await call(2, "Bolsa/ipo", {
    empresa: "5",
    acciones: "10",
    precio: "2",
    variación: "0.10",
  });
  const stock = await latest("Cotización");
  await call(3, "Bolsa/buy" + stock.id + "-200");
  assert.equal((await latest("Cotización")).amount, 210);
  await call(3, "Bolsa/sell" + stock.id + "-200");
});
import {
  permissions,
  guildId,
  guildRoles,
  membership,
} from "../server/roles.js";
test("Matriz Discord, acumulación, revocación y protección ante suplantación", async () => {
  const session = (ids) => ({ uid: "B", ...permissions(ids) });
  const apps = async (ids) =>
    new Set(
      (
        await run(db, session(ids), { actor: 3, roles: ["general"] })
      ).sections.map((s) => s.app),
    );
  const protectedApps = [
    "PDA",
    "Justicia",
    "Gobierno",
    "Hacienda",
    "Administración",
  ];
  for (const [role, expected] of Object.entries({
    "1588135955536150547": ["Justicia"],
    "1467579157096562911": ["Gobierno", "Hacienda"],
    "1401658101765111848": ["PDA"],
    "1000484335859798066": ["PDA"],
    "1492675912058273842": ["PDA"],
    "1275563945024946239": ["Administración"],
  })) {
    const a = await apps([role]);
    assert.deepEqual(
      protectedApps.filter((x) => a.has(x)),
      expected,
    );
    if (expected.includes("PDA")) {
      const result = await run(db, session([role]), { actor: 3 });
      assert.equal(
        result.sections.find((s) => s.app === "PDA").rows[0].title,
        guildRoles[role].force,
      );
    }
  }
  assert.deepEqual(permissions([1275563945024946239]).roles, []);
  const all = await apps(Object.keys(guildRoles));
  assert.ok(protectedApps.every((x) => all.has(x)));
  const none = await apps([]);
  assert.ok(protectedApps.every((x) => !none.has(x)));
  await assert.rejects(
    run(db, session([]), {
      actor: 3,
      op: randomUUID(),
      action: "Administración/adjust",
      roles: ["1275563945024946239"],
      fields: { importe: "30", cuenta: "3", operación: "Abono", motivo: "X" },
    }),
  );
  await assert.rejects(
    call(2, "Administración/rights", {
      discord: "A",
      función: "economía",
      acción: "Añadir",
      motivo: "X",
    }),
  );
  assert.equal(guildId, "907442123123601408");
  assert.equal(
    await membership("invalid", guildId, "B", async () => ({ ok: false })),
    null,
  );
  assert.equal(
    await membership("invalid", guildId, "B", async () => ({
      ok: true,
      json: async () => ({ user: { id: "A" }, roles: Object.keys(guildRoles) }),
    })),
    null,
  );
});
test("Catálogo, stock, congelación, auditoría y niveles", async () => {
  await call(2, "Administración/product", {
    nombre: "Coche",
    categoría: "Vehículos",
    descripción: "Prueba",
    precio: "5",
    stock: "1",
    vendedor: "1",
  });
  const p = await latest("Producto");
  await call(2, "Administración/freeze", {
    cuenta: "3",
    estado: "Congelar",
    motivo: "Prueba",
  });
  await assert.rejects(call(3, "Tienda/buy" + p.id + "-500"));
  await call(2, "Administración/freeze", {
    cuenta: "3",
    estado: "Descongelar",
    motivo: "Fin",
  });
  await call(3, "Tienda/buy" + p.id + "-500");
  await assert.rejects(call(2, "Tienda/buy" + p.id + "-500"));
  assert.equal((await latest("Vehículo")).a, 3);
  await call(2, "Administración/rights", {
    discord: "B",
    función: "auditor",
    acción: "Añadir",
    motivo: "Control",
  });
  assert.ok(
    (await call(3)).sections.some((s) => s.title === "Últimas operaciones"),
  );
  await assert.rejects(
    call(3, "Administración/freeze", {
      cuenta: "2",
      estado: "Congelar",
      motivo: "Prueba",
    }),
  );
  await call(2, "Administración/rights", {
    discord: "B",
    función: "auditor",
    acción: "Revocar",
    motivo: "Fin",
  });
  assert.ok(!(await call(3)).sections.some((s) => s.app === "Administración"));
});
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("Persistencia PostgreSQL al cerrar y abrir el directorio", async () => {
  const path = await mkdtemp(join(tmpdir(), "webcity-test-"));
  const one = await local(path);
  await one.exec(readFileSync("schema.sql", "utf8"));
  await city(one, (q) => q("insert into users(id,name) values('A','A')"));
  await run(
    one,
    { uid: "A", roles: [] },
    {
      actor: 0,
      op: randomUUID(),
      action: "Inicio/new",
      fields: person("Persistente"),
    },
  );
  await one.close();
  const two = await local(path);
  try {
    assert.equal(
      (await run(two, { uid: "A", roles: [] }, {})).mine[0].name,
      "Persistente",
    );
  } finally {
    await two.close();
  }
});
test("PDA por cuerpo, retirada del rol y bloqueo de mutaciones", async () => {
  for (const [role, prefix] of [
    ["1401658101765111848", "GUB"],
    ["1000484335859798066", "ME"],
    ["1492675912058273842", "CNP"],
  ]) {
    const data = {
      actor: 3,
      action: "PDA/report",
      fields: {
        tipo: "Informe",
        cuenta: "2",
        motivo: "Test",
        descripción: "Prueba",
        cuerpo: "Otro",
      },
      op: randomUUID(),
    };
    await run(db, { uid: "B", ...permissions([role]) }, data);
    assert.equal((await latest("Informe")).data.placa, prefix + "-3");
    await assert.rejects(
      run(db, { uid: "B", ...permissions([]) }, { ...data, op: randomUUID() }),
    );
  }
  const two = permissions(["1000484335859798066", "1492675912058273842"]);
  assert.equal(two.forces.length, 2);
  const adminOnly = { uid: "B", ...permissions(["1275563945024946239"]) };
  for (const action of [
    "Hacienda/tax",
    "Gobierno/agency",
    "Justicia/case",
    "PDA/report",
  ]) {
    await assert.rejects(
      run(db, adminOnly, { actor: 3, action, op: randomUUID() }),
      /no autorizada/,
    );
  }
});
test("Reversión tras fallo en la segunda cuenta y embargo inmobiliario", async () => {
  const before = await balance(2);
  await call(2, "Administración/freeze", {
    cuenta: "3",
    estado: "Congelar",
    motivo: "Test",
  });
  await assert.rejects(
    call(2, "Banco/transfer2", {
      destino: "3",
      importe: "5",
      concepto: "Reversión",
    }),
  );
  assert.equal(await balance(2), before);
  await call(2, "Administración/freeze", {
    cuenta: "3",
    estado: "Descongelar",
    motivo: "Test",
  });
  const h = await latest("Vivienda");
  await call(2, "Justicia/case", {
    cuenta: String(h.a),
    motivo: "Caso",
    documentación: "Test",
  });
  await call(2, "Justicia/hold" + (await latest("Expediente")).id, {
    tipo: "Vivienda",
    vivienda: String(h.id),
    motivo: "Orden",
  });
  await assert.rejects(call(h.a, "Vivienda/sell" + h.id, { precio: "100" }));
  await call(2, "Justicia/release" + (await latest("Embargo")).id, {
    motivo: "Archivo",
  });
  assert.equal((await latest("Vivienda")).status, "Comprada");
});
test("Diagnóstico de pertenencia OAuth sin exponer tokens", async () => {
  const match = await membership("test", guildId, "B", async (url) => {
    assert.equal(
      url,
      "https://discord.com/api/v10/users/@me/guilds/907442123123601408/member",
    );
    return {
      ok: true,
      json: async () => ({
        roles: ["1275563945024946239", "1467579157096562911"],
        user: { id: "B" },
      }),
    };
  });
  assert.deepEqual(match.roles, ["general", "gobierno", "hacienda"]);
  assert.equal(match.verified.matched.length, 2);
  assert.equal(JSON.stringify(match).includes("test"), false);
  for (const [status, label] of [
    [401, "caducado"],
    [403, "denegado"],
    [404, "907442123123601408"],
    [429, "limitado"],
  ]) {
    const reason = await membership(
      "test",
      guildId,
      "B",
      async () => ({ ok: false, status }),
      (msg) => msg,
    );
    assert.ok(reason.includes(label));
  }
});
import { verifier } from "../server/verification.js";
test("El alta reutiliza la sesión verificada, y las escrituras institucionales se vuelven a verificar", async () => {
  let time = 0,
    calls = 0;
  const v = verifier(
    async () => {
      calls++;
      throw Object.assign(Error("Límite temporal"), {
        temporary: true,
        retryAfter: 1,
      });
    },
    () => time,
  );
  const session = { uid: "A" },
    result = permissions(["1275563945024946239"]);
  v.seed("user", result);
  for (const input of [
    { actor: 0 },
    { actor: 0, action: "Inicio/new" },
    { actor: 2 },
  ])
    assert.equal(await v.verify("user", session, input), result);
  assert.equal(calls, 0);
  await assert.rejects(
    v.verify("user", session, { actor: 2, action: "Administración/adjust" }),
  );
  time = 120000;
  assert.equal(
    await v.verify("user", session, { actor: 0, action: "Inicio/new" }),
    result,
  );
  time = 301000;
  const results = await Promise.allSettled([
    v.verify("user", session, {}),
    v.verify("user", session, {}),
  ]);
  assert.equal(calls, 2);
  assert.ok(results.every((x) => x.status === "rejected"));
});
test("Plaza, validación de foto, reintento y privacidad", async () => {
  const b = await call(0, undefined, {}, "B");
  assert.equal(b.mine[0].data.plaza, 1);
  const f = { ...person("Segunda"), plaza: "2" };
  await assert.rejects(
    call(0, "Inicio/new", { ...f, foto: "" }, "B"),
    /Falta foto/,
  );
  await assert.rejects(
    call(0, "Inicio/new", { ...f, foto: "data:image\/jpeg;base64,AAAA" }, "B"),
    /leer la foto/,
  );
  await assert.rejects(
    call(0, "Inicio/new", { ...f, plaza: "1" }, "B"),
    /plaza/,
  );
  assert.equal((await call(0, undefined, {}, "B")).mine.length, 1);
  const op = randomUUID();
  const [a, repeated] = await Promise.all([
    call(0, "Inicio/new", f, "B", op),
    call(0, "Inicio/new", f, "B", op),
  ]);
  assert.equal(a.mine.length, 2);
  assert.equal(repeated.mine[1].id, a.mine[1].id);
  assert.notEqual(a.mine[1].data.foto, a.mine[0].data.foto);
  assert.ok(!JSON.stringify(a).includes("base64"));
  assert.equal(a.mine[1].data.dirección, undefined);
  assert.equal(a.mine[1].data.teléfono, undefined);
});
import { provision, vehicles } from "../server/catalogue.js";
test("Dotación única, acceso exclusivo y presupuesto público", async () => {
  await provision(db);
  assert.equal(await balance(1), 5000000000000);
  assert.equal(vehicles.length, 69);
  const a = await latest("Modelo");
  assert.equal(
    (await call(3)).sections.find((s) => s.app === "Concesionario").rows.length,
    69,
  );
  const govt = permissions(["1467579157096562911"]);
  const boss = permissions(["1275563945024946239"]);
  const board = permissions(["1501182905416679555"]);
  const as = (access, action, fields) =>
    run(
      db,
      { uid: "A", ...access },
      { actor: 2, op: randomUUID(), action, fields },
    );
  const panel = await as(boss);
  assert.ok(
    !panel.sections.some((s) =>
      ["Tesorería", "Gobierno", "Hacienda"].includes(s.app),
    ),
  );
  assert.ok(
    !panel.forms.some(
      (f) => f.code === "Bolsa/ipo" || f.code === "Empresas/manage",
    ),
  );
  await as(govt, "Gobierno/invest", {
    destino: "3",
    importe: "2000000",
    concepto: "Financiación",
  });
  const opening = await balance(1);
  await provision(db);
  assert.equal(await balance(1), opening);
  const org = (
    await city(db, (q) => q("select id from accounts where name='Bomberos'"))
  )[0];
  await as(govt, "Gobierno/allocate" + org.id, {
    periodicidad: "Anual",
    periodo: "2026",
    importe: "15000",
    concepto: "Personal",
  });
  assert.equal(await balance(org.id), 1500000);
  await as(govt, "Gobierno/return" + org.id, {
    importe: "250",
    concepto: "Devolución",
  });
  assert.equal(await balance(org.id), 1475000);
  await assert.rejects(as(boss, "Gobierno/allocate" + org.id, {}));
  await call(3, "Empresas/open", {
    nombre: "Empresa IC",
    actividad: "Comercio",
  });
  const r = await latest("Solicitud empresarial");
  await assert.rejects(
    as(boss, "Empresas/review" + r.id, { decisión: "Admitir", motivo: "X" }),
  );
  await as(board, "Empresas/review" + r.id, {
    decisión: "Admitir",
    motivo: "X",
  });
  const company = (
    await city(db, (q) => q("select id from accounts where name='Empresa IC'"))
  )[0];
  await call(3, "Bolsa/apply" + company.id, { motivo: "Capital" });
  const ipo = await latest("Solicitud de cotización");
  await as(board, "Bolsa/reject" + ipo.id, { motivo: "Revisión" });
  assert.equal((await latest("Solicitud de cotización")).status, "Denegada");
  const before = await balance(3);
  await call(3, "Concesionario/buy" + a.id + "-" + a.amount);
  assert.equal(await balance(3), before - a.amount);
  assert.match((await latest("Vehículo")).data.matrícula, /^BCN-/);
  const house = await latest("Vivienda");
  await call(3, "Tienda/buy" + house.id + "-" + house.amount + "-1");
  assert.equal((await latest("Vivienda")).a, 3);
  const permit = await latest("Permiso");
  await call(3, "Licencias/buy" + permit.id + "-" + permit.amount);
  assert.equal((await latest("Licencia")).status, "Válida");
});
test("Código penal, órdenes pendientes, ejecución única y sentencias", async () => {
  const rule = await latest("Norma IC");
  const data = {
    tipo: "Multa",
    cuenta: "3",
    motivo: rule.title,
    descripción: "Prueba",
    importe: String(rule.amount / 100),
    artículos: String(rule.id),
  };
  await assert.rejects(call(2, "PDA/report", { ...data, importe: "1" }));
  await call(2, "PDA/report", data);
  const fine = await latest("Multa");
  await assert.rejects(call(3, "Banco/settle" + fine.id, { importe: "1" }));
  await call(3, "Banco/settle" + fine.id, {
    importe: data.importe,
    concepto: "Multa",
  });
  await call(2, "Justicia/case", {
    cuenta: "3",
    motivo: "Causa",
    documentación: "Acta",
  });
  const file = await latest("Expediente");
  await call(2, "Justicia/order" + file.id, {
    tipo: "Orden de detención",
    motivo: "Orden IC",
    documento: "Expediente",
  });
  const order = await latest("Orden de detención");
  const pending = async () =>
    (await call(2)).sections.find(
      (s) => s.app === "PDA" && s.title === "Órdenes pendientes",
    ).rows.length;
  assert.equal(await pending(), 1);
  await assert.rejects(
    call(3, "PDA/execute" + order.id, { descripción: "Prueba" }),
  );
  await call(2, "PDA/execute" + order.id, { descripción: "Prueba" });
  assert.equal(await pending(), 0);
  await assert.rejects(
    call(2, "PDA/execute" + order.id, { descripción: "Prueba" }),
  );
  assert.equal((await latest("Detención")).parent, order.id);
  await call(2, "Justicia/order" + file.id, {
    tipo: "Sentencia",
    motivo: "Resolución IC",
    documento: "Texto IC",
  });
  assert.equal((await latest("Sentencia")).a, 3);
});
test("Pasaporte, padrón, empleo privado y boletín", async () => {
  await city(db, (q) =>
    q(
      "update accounts set data=jsonb_set(data,'{nacionalidad}',to_jsonb('Francesa'::text)) where id=3",
    ),
  );
  assert.equal(
    (await call(3)).sections.find((s) => s.style === "passport").rows[0].origen,
    "Francesa",
  );
  await call(3, "Perfil/register", { municipio: "Barcelona" });
  await call(2, "Gobierno/visa" + (await latest("Padrón")).id, {
    situación: "Regulado",
    motivo: "Comprobado",
  });
  assert.equal((await call(3)).mine[0].data.residencia, "Regulado");
  await call(3, "Empleo/hire", {
    cuenta: "4",
    puesto: "Técnico",
    salario: "200",
    concepto: "Prueba",
  });
  assert.ok(
    (await call(4)).sections
      .find((s) => s.title === "Empleos actuales")
      .rows.some((x) => x.title === "Técnico"),
  );
  await call(3, "Empleo/pay" + (await latest("Contrato")).id, {
    periodo: "Marzo",
  });
  assert.equal(await balance(4), 20000);
  await call(2, "Boletín/publish", {
    organismo: "1",
    tipo: "Anuncio",
    título: "Prueba",
    texto: "Boletín",
  });
  assert.equal((await latest("BOE")).title, "Prueba");
});
