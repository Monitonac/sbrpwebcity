import { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Car,
  Landmark,
  IdCard,
  Send,
  House,
  Store,
  FileBadge,
  BriefcaseBusiness,
  Building2,
  ChartCandlestick,
  Newspaper,
  Shield,
  Scale,
  Castle,
  Receipt,
  Wallet,
  Settings,
  Bell,
  SlidersHorizontal,
  LayoutGrid,
  X,
  Minus,
  Search,
  Maximize2,
  LogOut,
  Users,
  Plus,
  ChevronRight,
  Pause,
  Play,
  Clock3,
  LockKeyhole,
  ArrowUpRight,
  Layers,
} from "lucide-react";

import "@fontsource/rajdhani/latin-700.css";
import "@fontsource/rajdhani/latin-600.css";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "./style.css";
import "./modules.css";
import { Dispatch, PoliceForm } from "./Dispatch";
import Characters, { PhotoField, age } from "./Characters";
const icons: Record<string, typeof Shield> = {
  Perfil: IdCard,
  Banco: Landmark,
  Telegram: Send,
  Vivienda: House,
  Tienda: Store,
  Concesionario: Car,
  Licencias: FileBadge,
  Empresas: Building2,
  Empleo: BriefcaseBusiness,
  Bolsa: ChartCandlestick,
  Boletín: Newspaper,
  PDA: Shield,
  Justicia: Scale,
  Gobierno: Castle,
  Hacienda: Receipt,
  Tesorería: Wallet,
  Administración: SlidersHorizontal,
  Avisos: Bell,
  Ajustes: Settings,
};
const colors = [
  "#3575a7",
  "#137e74",
  "#2688bf",
  "#ad7644",
  "#95609a",
  "#306591",
  "#517096",
  "#4668bb",
  "#a56a51",
  "#218575",
  "#546385",
  "#25559d",
  "#836946",
  "#52668b",
  "#42868d",
  "#33715d",
  "#814961",
];
const money = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(
    n / 100,
  );
const date = (v: string) =>
  new Date(v).toLocaleString("es-ES", {
    dateStyle: "short",
    timeStyle: "short",
  });
type Item = Record<string, any>;
function Icon({ app }: { app: string }) {
  const I = icons[app] || Layers;
  return (
    <i
      style={{
        backgroundColor: colors[Object.keys(icons).indexOf(app)] || "#436179",
      }}
    >
      <I />
    </i>
  );
}
function Brand() {
  return (
    <strong className="brand">
      <img
        className="serverLogo"
        src="/sbrp.png"
        alt="Logo de Spanish Barcelona Roleplay"
      />
      <div>
        Spanish Barcelona Roleplay<span>WebCity</span>
      </div>
    </strong>
  );
}
async function api(data: Item, route = "") {
  const r = await fetch("/api/city" + route, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const v = await r.json();
  if (v.error)
    throw Object.assign(Error(v.error), { retryAfter: v.retryAfter });
  return v;
}
function Details({ data }: { data: Item }) {
  return (
    <>
      {Object.entries(data).map(([k, v]) =>
        v !== null &&
        v !== undefined &&
        v !== "" &&
        !["foto", "imagen", "series", "plaza"].includes(k) ? (
          <div key={k} className="detail">
            <small>{k}</small>
            <span>
              {typeof v === "object"
                ? JSON.stringify(v)
                : typeof v === "boolean"
                  ? v
                    ? "Sí"
                    : "No"
                  : String(v)}
            </span>
          </div>
        ) : null,
      )}
    </>
  );
}
function Row({ r, buttons }: { r: Item; buttons: any }) {
  const {
    title,
    id,
    kind,
    status,
    amount,
    data = {},
    created,
    a,
    b,
    parent,
    ...extra
  } = r;
  const points: number[] = data.series || [];
  return (
    <article>
      {data.imagen ? (
        <img loading="lazy" className="photo" alt={title} src={data.imagen} />
      ) : kind === "Modelo" ? (
        <div className="noCar">
          <Car size={40} />
          Vista no disponible
        </div>
      ) : null}
      <small>
        {kind} {id && "#" + id} {created && " · " + date(created)}
      </small>
      <h3>{title}</h3>
      {status && <em>{status}</em>} {!!amount && <b>{money(amount)}</b>}
      {points.length > 1 && (
        <svg viewBox="0 0 250 64">
          <polyline
            stroke="#14937f"
            fill="none"
            strokeWidth="2"
            points={points
              .map((p, i) =>
                [
                  (i * 248) / (points.length - 1) + 1,
                  60 -
                    (55 * (p - Math.min(...points))) /
                      Math.max(1, Math.max(...points) - Math.min(...points)),
                ].join(","),
              )
              .join(" ")}
          />
        </svg>
      )}
      <Details
        data={{
          titular: a,
          contraparte: b,
          referencia: parent,
          ...extra,
          ...data,
        }}
      />
      {buttons}
    </article>
  );
}
function Access({ user }: { user: Item }) {
  const verified = user.verified;
  if (!verified) return null;
  const names: Record<string, string> = {
    general: "Administración general",
    justicia: "Justicia",
    gobierno: "Gobierno",
    hacienda: "Hacienda",
    policía: "PDA",
  };
  const roles = [
    ...user.rights.map((k: string) => names[k] || k),
    ...(user.forces || []).map((f: Item) => f.force),
  ];
  return (
    <details className="access">
      <summary>Discord · {roles.join(" · ") || "Ciudadanía"}</summary>
      <p>
        Cuenta {user.id}
        <br />
        Servidor {verified.guild}
      </p>
      <p>
        Discord ha devuelto {verified.roleCount} roles.{" "}
        {verified.matched.length
          ? "IDs con acceso en WebCity · " + verified.matched.join(", ")
          : "Ninguno coincide con los roles configurados."}
      </p>
    </details>
  );
}
const scenes = ["Emergencias", "Operativo policial", "Campamento", "Convoy"];
const shot = (i: number) => "/assets/sbrp-" + (i + 1) + ".png";
function Panels({
  app,
  parts,
  render,
}: {
  app: string;
  parts: Item[];
  render: (f: Item, j: number) => React.ReactNode;
}) {
  const [tab, choose] = useState("");
  if (
    parts.length < 2 ||
    ![
      "Tienda",
      "Gobierno",
      "Tesorería",
      "Concesionario",
      "Empresas",
      "Administración",
      "Licencias",
      "Empleo",
    ].includes(app)
  )
    return <>{parts.map(render)}</>;
  if (app === "Gobierno")
    parts.sort(
      (a, b) =>
        Number(b.title === "Organismos") - Number(a.title === "Organismos"),
    );
  const selected = parts.find((p) => p.title === tab) || parts[0];
  return (
    <>
      <nav className="panelTabs">
        {parts.map((p, i) => (
          <button
            key={i}
            aria-pressed={p === selected}
            onClick={() => choose(p.title)}
          >
            {p.title} · {p.rows.length}
          </button>
        ))}
      </nav>
      {render(selected, parts.indexOf(selected))}
    </>
  );
}
function App() {
  const [scene, changeScene] = useState(() =>
    scenes[Number(localStorage.wall)] ? Number(localStorage.wall) : 0,
  );
  const [playing, play] = useState(() =>
    localStorage.rotation === undefined
      ? !matchMedia("(prefers-reduced-motion: reduce)").matches
      : localStorage.rotation === "true",
  );
  function rotate(value: boolean) {
    play(value);
    localStorage.rotation = String(value);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (!document.hidden) changeScene((i) => (i + 1) % scenes.length);
    }, 13000);
    return () => clearInterval(timer);
  }, [playing, scene]);
  const picker = (
    <div className="scenePicker" role="group" aria-label="Fondos del servidor">
      {scenes.map((label, i) => (
        <button
          type="button"
          aria-label={label}
          title={label}
          key={label}
          aria-pressed={i === scene}
          onClick={() => {
            changeScene(i);
            localStorage.wall = String(i);
            rotate(false);
          }}
        >
          <img src={shot(i)} alt="" />
        </button>
      ))}
      <button
        type="button"
        className="rotation"
        aria-label={playing ? "Pausar fondos" : "Reproducir fondos"}
        title={playing ? "Pausar fondos" : "Reproducir fondos"}
        onClick={() => rotate(!playing)}
      >
        {playing ? <Pause size={16} /> : <Play size={16} />}
      </button>
    </div>
  );
  const [s, set] = useState<Item>({}),
    [actor, select] = useState(0),
    [windows, win] = useState<string[]>([]),
    [hidden, hide] = useState<string[]>([]),
    [menu, toggle] = useState(false),
    [search, find] = useState(""),
    [dialog, show] = useState<Item>(),
    [busy, wait] = useState(false),
    [uploading, upload] = useState(false),
    [toast, say] = useState(""),
    [time, tick] = useState(new Date()),
    [compact, mode] = useState(localStorage.compact === "true");
  const seq = useRef(0),
    lock = useRef(false);
  const retryAt = useRef(0),
    reconnect = useRef(false);
  async function refresh(n = actor, fresh = false) {
    const i = ++seq.current;
    try {
      const v = await api({ actor: n, fresh });
      if (i === seq.current) {
        reconnect.current = false;
        set(v);
        if (n) {
          const allowed = new Set(
            [...(v.forms || []), ...(v.sections || [])].map((f) => f.app),
          );
          win((w) => w.filter((a) => allowed.has(a) || a === "Ajustes"));
          show((d) =>
            d && !v.forms?.some((f: Item) => f.code === d.code) ? undefined : d,
          );
        }
        if (v.guest && n) reset();
      }
    } catch (e: any) {
      if (i === seq.current) {
        if (e.retryAfter || e instanceof TypeError) {
          reconnect.current = true;
          retryAt.current = Date.now() + 1000 * (e.retryAfter || 10);
          set((prev: Item) =>
            prev.user ? prev : { failure: "Reconectando…" },
          );
          return;
        }
        set({ failure: e.message });
        win([]);
        show(undefined);
        say(e.message);
      }
    }
  }
  function reset(n = 0) {
    seq.current++;
    win([]);
    hide([]);
    toggle(false);
    show(undefined);
    lastNotice.current = 0;
    set({});
    retryAt.current = 0;
    select(n);
    if (n === actor) void refresh(n);
  }
  useEffect(() => {
    refresh(actor, true);
    const t = setInterval(() => {
      tick(new Date());
      if (
        (actor || reconnect.current) &&
        !document.hidden &&
        !lock.current &&
        Date.now() >= retryAt.current
      )
        refresh();
    }, 12000);
    return () => clearInterval(t);
  }, [actor]);
  useEffect(() => {
    const t = setTimeout(() => say(""), 4500);
    return () => clearTimeout(t);
  }, [toast]);
  async function send(fields: Item) {
    if (lock.current) return;
    lock.current = true;
    wait(true);
    try {
      await api({ actor, action: dialog!.code, op: dialog!.op, fields });
      show(undefined);
      say("Operación registrada");
      await refresh();
    } catch (e: any) {
      say(e.message);
    } finally {
      wait(false);
      lock.current = false;
    }
  }
  const forms: Item[] = s.forms || [],
    sections: Item[] = s.sections || [],
    me = s.mine?.find((a: Item) => a.id === actor);
  const apps = Object.keys(icons).filter(
    (k) =>
      ["Perfil", "Ajustes"].includes(k) ||
      [...forms, ...sections].some((f) => f.app === k),
  );
  const open = (k: string) => {
    win((w) => [...w.filter((x) => x !== k), k]);
    hide((h) => h.filter((x) => x !== k));
    toggle(false);
    find("");
  };
  function launch(f: Item) {
    upload(false);
    show({ ...f, op: crypto.randomUUID() });
  }
  const buttons = (app: string, at = "", row?: Item) =>
    forms
      .filter((f) => f.app === app && String(f.at) === at)
      .map((f) => (
        <button key={f.code} onClick={() => launch({ ...f, row })}>
          {f.label}
        </button>
      ));
  const logout = () =>
    api({}, "?route=logout")
      .then(() => location.reload())
      .catch((e) => say(e.message));
  const notices = sections.find((f) => f.app === "Avisos")?.rows || [];
  const lastNotice = useRef(0);
  useEffect(() => {
    const first = notices[0];
    if (first && first.id !== lastNotice.current) {
      if (lastNotice.current && first.status === "Activo") say(first.title);
      lastNotice.current = first.id;
    }
  }, [s]);
  const unread = sections
    .find((f) => f.app === "Avisos")
    ?.rows.filter((r: Item) => r.status === "Activo").length;
  const avatar = (a: Item) =>
    a.data?.foto || s.user.avatar ? (
      <img className="avatar" src={a.data?.foto || s.user.avatar} />
    ) : (
      <i>{a.name[0]}</i>
    );
  const launcher = (k: string) => (
    <button className="launch" key={k} onClick={() => open(k)}>
      <Icon app={k} />
      {k}
    </button>
  );
  return (
    <main className={compact ? "compact" : ""}>
      <div className="sky" aria-hidden>
        {scenes.map((label, i) => (
          <img
            key={label}
            className={scene === i ? "selected" : ""}
            src={shot(i)}
            alt=""
            style={{
              objectPosition: ["63% 45%", "52% 42%", "55% 41%", "45% 45%"][i],
            }}
          />
        ))}
      </div>
      <header>
        <Brand />

        <div className="grow" />
        {!me && (
          <div className="cityTime">
            <Clock3 size={15} />
            {time.toLocaleTimeString("es-ES", {
              timeZone: "Europe/Madrid",
              hour: "2-digit",
              minute: "2-digit",
            })}{" "}
            <span>Barcelona</span>
          </div>
        )}
        {me && (
          <>
            <button onClick={() => open("Avisos")}>
              <Bell size={17} />
              {unread || ""}
            </button>
            <button onClick={() => open("Ajustes")}>
              {avatar(me)}
              {me.name}
            </button>
          </>
        )}
        {s.user && (
          <button aria-label="Salir" onClick={logout}>
            <LogOut size={17} />
          </button>
        )}
      </header>
      {!s.user && !s.guest ? (
        <div className="center">
          {s.failure || "Conectando…"}{" "}
          <button onClick={logout}>Cerrar sesión</button>
        </div>
      ) : s.guest ? (
        <div className="welcome portal">
          {location.hash.startsWith("#error=") && (
            <div className="authError" role="alert">
              {new URLSearchParams(location.hash.slice(1)).get("error")}
            </div>
          )}
          <div className="kicker">
            <span /> SBRP &nbsp; / &nbsp; PORTAL CIUDADANO
          </div>
          <h1>
            Web<span>City</span>
          </h1>
          <p>
            Gestiona tus personajes, documentos y trámites de Spanish Barcelona
            Roleplay.
          </p>
          {s.local ? (
            <>
              <h4>Pruebas locales · Datos independientes</h4>
              {["Local A", "Local B"].map((name) => (
                <button
                  key={name}
                  onClick={() =>
                    api({ name }, "?route=test")
                      .then(() => refresh())
                      .catch((e) => say(e.message))
                  }
                >
                  {name}
                  <ChevronRight size={17} />
                </button>
              ))}
            </>
          ) : (
            <>
              <a className="discord" href="/api/city?route=login">
                <svg
                  width="26"
                  height="22"
                  viewBox="0 0 24 20"
                  fill="currentColor"
                  aria-hidden
                >
                  <path
                    fillRule="evenodd"
                    d="M5 2Q7 1 9 1L10 3Q12 2.7 14 3L15 1Q17 1 19 2Q23 7 23 15Q20 18 17 18L15.5 16L18 14.5Q12 17 6 14.5L8.5 16L7 18Q4 18 1 15Q1 7 5 2M6.5 10a2 2.4 0 1 0 4 0a2 2.4 0 1 0-4 0M13.5 10a2 2.4 0 1 0 4 0a2 2.4 0 1 0-4 0"
                  />
                </svg>
                Entrar con Discord <ArrowUpRight size={19} />
              </a>
              <div className="requirement">
                <LockKeyhole size={14} /> Solo para miembros del servidor
              </div>
            </>
          )}
          {picker}
        </div>
      ) : !me ? (
        <Characters
          mine={s.mine}
          choose={reset}
          access={<Access user={s.user} />}
          save={async (fields, op) => {
            if (lock.current)
              throw Error("La operación anterior sigue en curso.");
            lock.current = true;
            try {
              const request = () =>
                api({ actor: 0, action: "Inicio/new", op, fields });
              const result = await request().catch(async (error) => {
                if (!error.retryAfter || error.retryAfter > 30) throw error;
                await new Promise((resolve) =>
                  setTimeout(resolve, Math.max(1, error.retryAfter) * 1000),
                );
                return request();
              });
              if (!result.mine)
                throw Error("No se pudo confirmar el alta. Reinténtalo.");
              set((prev: Item) => ({ ...prev, mine: result.mine }));
              say("Personaje " + fields.plaza + " registrado");
            } finally {
              lock.current = false;
            }
          }}
        />
      ) : (
        <>
          <div className="clock">
            {time.toLocaleTimeString("es-ES", {
              hour: "2-digit",
              minute: "2-digit",
            })}
            <p>
              {time.toLocaleDateString("es-ES", {
                weekday: "long",
                day: "numeric",
                month: "long",
              })}
            </p>
          </div>
          <div className="desktop" onClick={() => toggle(false)}>
            {apps
              .filter((k) => k !== "Avisos" && k !== "Ajustes")
              .map(launcher)}
          </div>
          {windows.map((app, i) => (
            <Window
              key={app}
              {...{ app, i }}
              hidden={hidden.includes(app)}
              focus={() =>
                win((w) =>
                  w.at(-1) === app ? w : [...w.filter((x) => x !== app), app],
                )
              }
              close={() => win((w) => w.filter((x) => x !== app))}
              minimize={() => hide((h) => [...h, app])}
            >
              {app === "Telegram" && (
                <div className="socialHead">
                  <Send />
                  <div>
                    <h3>Telegram SBRP</h3>Todas las publicaciones son visibles
                    para la comunidad.
                  </div>
                </div>
              )}
              {app === "Perfil" && (
                <article className="dni">
                  <img className="seal" alt="" src="/sbrp.png" />
                  <small>DOCUMENTO DE IDENTIDAD · SBRP</small>
                  <h2>
                    {avatar(me)} {me.name}
                  </h2>
                  <Details
                    data={{
                      ...me.data,
                      edad: age(me.data.nacimiento),
                      nombre: null,
                      cuenta: me.id,
                      saldo: money(me.balance),
                    }}
                  />
                </article>
              )}
              {app === "Ajustes" && (
                <article>
                  <h3>{s.user.name}</h3>
                  <Access user={s.user} />
                  <button onClick={() => reset()}>
                    <Users />
                    Cambiar personaje
                  </button>
                  <button
                    onClick={() => {
                      localStorage.compact = String(!compact);
                      mode(!compact);
                    }}
                  >
                    Iconos {compact ? "normales" : "compactos"}
                  </button>
                  <button onClick={logout}>Cerrar sesión</button>
                  <h4>Fondo de escritorio</h4>
                  {picker}
                </article>
              )}
              {app !== "Avisos" &&
                notices.some(
                  (n: Item) => n.data.app === app && n.status === "Activo",
                ) && (
                  <p className="notice">
                    {
                      notices.find(
                        (n: Item) =>
                          n.data.app === app && n.status === "Activo",
                      ).title
                    }
                  </p>
                )}
              {["PDA", "Justicia"].includes(app) ? (
                <Dispatch
                  app={app}
                  parts={sections.filter((p) => p.app === app)}
                  forms={forms.filter((f) => f.app === app)}
                  launch={launch}
                  render={(f, extra) => (
                    <Section
                      f={f}
                      buttons={(r) => (
                        <>
                          {extra(r)}
                          {[
                            "Registro de ciudadanos",
                            "Personas y empresas",
                          ].includes(f.title)
                            ? null
                            : buttons(app, String(r.id), r)}
                        </>
                      )}
                    />
                  )}
                />
              ) : (
                <>
                  {buttons(app)}
                  <Panels
                    app={app}
                    parts={sections.filter((f) => f.app === app)}
                    render={(f, j) => (
                      <Section
                        key={j}
                        f={f}
                        buttons={(r: Item) => (
                          <>
                            {app === "Bolsa" &&
                              r.kind === "Solicitud de cotización" &&
                              r.status === "Pendiente" &&
                              forms.some((x) => x.code === "Bolsa/ipo") && (
                                <button
                                  onClick={() =>
                                    launch({
                                      ...forms.find(
                                        (x) => x.code === "Bolsa/ipo",
                                      ),
                                      defaults: { empresa: r.a },
                                    })
                                  }
                                >
                                  Admitir cotización
                                </button>
                              )}
                            {buttons(
                              app,
                              r.kind === "Cuenta"
                                ? "cuenta" + r.id
                                : r.kind === "Organismo"
                                  ? "org" + r.id
                                  : f.style === "ledger" ||
                                      r.kind === "Empresa" ||
                                      !r.id
                                    ? "ninguno"
                                    : String(r.id),
                              r,
                            )}
                          </>
                        )}
                      />
                    )}
                  />{" "}
                </>
              )}
            </Window>
          ))}
          {menu && (
            <aside>
              <input
                autoFocus
                placeholder="Buscar aplicación"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
              <div>
                {apps
                  .filter((k) => k.toLowerCase().includes(search.toLowerCase()))
                  .map(launcher)}
              </div>
            </aside>
          )}
          <footer>
            <button aria-label="Aplicaciones" onClick={() => toggle(!menu)}>
              <LayoutGrid />
            </button>
            <button aria-label="Buscar" onClick={() => toggle(true)}>
              <Search />
            </button>
            {[...new Set(["Perfil", "Banco", "Telegram", ...windows])].map(
              (k) => (
                <button
                  title={k}
                  key={k}
                  className={windows.includes(k) ? "active" : ""}
                  onClick={() => open(k)}
                >
                  <Icon app={k} />
                </button>
              ),
            )}
            <button aria-label="Ajustes" onClick={() => open("Ajustes")}>
              <Settings />
            </button>
          </footer>
        </>
      )}
      {dialog && (
        <div className="overlay">
          <form
            className={dialog.code === "PDA/report" ? "policeForm" : ""}
            onSubmit={(e) => {
              e.preventDefault();
              send(Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <button
              type="button"
              className="close"
              aria-label="Cancelar"
              disabled={busy}
              onClick={() => show(undefined)}
            >
              <X />
            </button>
            <small>{dialog.app}</small>
            <h2>{dialog.label}</h2>
            {dialog.at && (
              <p>
                Referencia · {String(dialog.at).replace("cuenta", "Cuenta #")}
              </p>
            )}
            {dialog.row && (
              <p className="receipt">
                {dialog.row.title}{" "}
                {!!dialog.row.amount && money(dialog.row.amount)}
              </p>
            )}
            {dialog.code === "Telegram/register" && (
              <p>
                Usa una contraseña exclusiva para tu perfil de rol, de al menos
                ocho caracteres.
              </p>
            )}
            {dialog.spec.includes("imagen") && dialog.app !== "Telegram" && (
              <p>Usa enlaces de cdn.discordapp.com.</p>
            )}
            {dialog.code === "PDA/report" ? (
              <PoliceForm
                dialog={dialog}
                parts={sections.filter((p) => p.app === "PDA")}
              />
            ) : (
              dialog.spec
                .split(",")
                .filter(Boolean)
                .map((field: string) => {
                  const [key, type] = field.split(":"),
                    name = key.replace("?", ""),
                    props = { name, required: !key.endsWith("?") };
                  if (type === "attachment" || type === "photo")
                    return (
                      <PhotoField
                        key={name}
                        attachment={type === "attachment"}
                        onBusy={upload}
                      />
                    );
                  const paying = dialog.code.includes("/settle");
                  const fieldDefault =
                    dialog.defaults?.[name] ??
                    (paying
                      ? name === "importe"
                        ? (dialog.row.amount / 100).toFixed(2)
                        : name === "concepto"
                          ? dialog.row.title
                          : ""
                      : dialog.row?.kind === "Norma IC"
                        ? name === "título"
                          ? dialog.row.title
                          : name === "importe"
                            ? dialog.row.amount / 100
                            : dialog.row.data[name]
                        : undefined);
                  if (
                    ["orden", "order"].some((x) =>
                      dialog.code.includes("/" + x),
                    ) &&
                    name === "tipo" &&
                    dialog.defaults?.tipo
                  )
                    return (
                      <input
                        key={name}
                        type="hidden"
                        name="tipo"
                        value={dialog.defaults.tipo}
                      />
                    );
                  if (name === "cuenta" && dialog.code === "Justicia/case")
                    return (
                      <label key={name}>
                        Persona o empresa
                        <select {...props} defaultValue={fieldDefault || ""}>
                          <option value="" disabled>
                            Selecciona un titular
                          </option>
                          {sections
                            .find((s) => s.title === "Personas y empresas")
                            ?.rows.map((r: Item) => (
                              <option value={r.id} key={r.id}>
                                {r.title} · #{r.id}
                              </option>
                            ))}
                        </select>
                      </label>
                    );
                  return (
                    <label key={name}>
                      {name === "importe" ? "Cantidad (€)" : name}
                      {!props.required && !paying ? " (opcional)" : ""}
                      {type?.includes("|") ? (
                        <select {...props} defaultValue={fieldDefault}>
                          {type.split("|").map((v) => (
                            <option key={v}>{v}</option>
                          ))}
                        </select>
                      ) : type === "text" ? (
                        <textarea {...props} maxLength={5000} />
                      ) : (
                        <input
                          {...props}
                          defaultValue={fieldDefault}
                          readOnly={paying && name === "importe"}
                          type={type || "text"}
                          maxLength={160}
                        />
                      )}
                    </label>
                  );
                })
            )}
            <button disabled={busy || uploading}>
              {busy ? "Registrando…" : "Confirmar"}
            </button>
          </form>
        </div>
      )}
      {toast && <output>{toast}</output>}
    </main>
  );
}
function Section({ f, buttons }: { f: Item; buttons: (r: Item) => any }) {
  const [term, filter] = useState("");
  const rows = f.rows.filter((r: Item) =>
    JSON.stringify(r).toLowerCase().includes(term.toLowerCase()),
  );
  return (
    <section>
      <h4>
        {f.title} · {rows.length}
      </h4>
      {(f.rows.length > 3 || f.app === "PDA" || f.app === "Telegram") && (
        <input
          placeholder="Buscar en registros"
          value={term}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      <div className={f.style || "grid"}>
        {rows.map((r: Item, i: number) => (
          <Row r={r} key={i} buttons={buttons(r)} />
        ))}
      </div>
      {!rows.length && <p>Sin registros</p>}
    </section>
  );
}
function Window({ app, i, hidden, focus, close, minimize, children }: any) {
  const [pos, move] = useState([
      Math.max(0, (innerWidth - 860) / 2) + (i % 4) * 16,
      70 + (i % 4) * 18,
    ]),
    [max, expand] = useState(false);
  const drag = useRef<number[]>([]);
  return (
    <div
      className={"window " + app + (max ? " full" : "")}
      style={{
        display: hidden ? "none" : "",
        zIndex: i + 2,
        left: pos[0],
        top: pos[1],
      }}
      onPointerDown={focus}
    >
      <nav
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          drag.current = [e.clientX - pos[0], e.clientY - pos[1]];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId) && !max)
            move([
              Math.max(
                0,
                Math.min(innerWidth - 200, e.clientX - drag.current[0]),
              ),
              Math.max(
                0,
                Math.min(innerHeight - 110, e.clientY - drag.current[1]),
              ),
            ]);
        }}
      >
        <Icon app={app} />
        {app}
        <div className="grow" />
        <button aria-label="Minimizar" onClick={minimize}>
          <Minus />
        </button>
        <button aria-label="Maximizar" onClick={() => expand(!max)}>
          <Maximize2 />
        </button>
        <button aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </nav>
      <div className="body">{children}</div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
