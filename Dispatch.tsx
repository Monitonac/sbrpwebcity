import { useState } from "react";
import {
  Shield,
  Scale,
  BookOpen,
  FilePenLine,
  Search,
  Car,
  ScrollText,
  UserRoundCheck,
  Gavel,
  ClipboardList,
  IdCard,
  Receipt,
  ShieldAlert,
} from "lucide-react";
type Item = Record<string, any>;
const currency = (n: number) =>
  new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" }).format(
    n / 100,
  );
const icons: Record<string, typeof Shield> = {
  "Órdenes pendientes": ShieldAlert,
  "Registro de ciudadanos": Search,
  "Código penal IC": BookOpen,
  Vehículos: Car,
  Detenciones: UserRoundCheck,
  Multas: Receipt,
  Sentencias: Gavel,
  Licencias: IdCard,
  "Causas y resoluciones": Scale,
};
export function Dispatch({
  app,
  parts,
  forms,
  launch,
  render,
}: {
  app: string;
  parts: Item[];
  forms: Item[];
  launch: (f: Item) => void;
  render: (f: Item, extra: (r: Item) => React.ReactNode) => React.ReactNode;
}) {
  const police = app === "PDA";
  const [current, select] = useState("");
  const badge = parts.find((p) => p.title === "Identificación profesional");
  const tabs = parts.filter((p) => p !== badge);
  const byName = (k: string) => tabs.find((p) => p.title === k);
  const selected =
    byName(current) ||
    byName(police ? "Registro de ciudadanos" : "Causas y resoluciones") ||
    tabs[0];
  const get = (k: string) => forms.find((f) => f.code === app + "/" + k);
  const open = (code: string, defaults: Item = {}, label?: string) => {
    const form = get(code);
    if (form) launch({ ...form, defaults, label: label || form.label });
  };
  const quick = (type: string, defaults: Item = {}) =>
    open(
      "report",
      { tipo: type, ...defaults },
      type === "Detención"
        ? "Registrar arresto"
        : type === "Multa"
          ? "Imponer multa"
          : type,
    );
  const extras = (r: Item) => {
    if (police && selected.title === "Registro de ciudadanos")
      return (
        <div>
          <button onClick={() => quick("Detención", { cuenta: r.id })}>
            Arrestar
          </button>
          <button onClick={() => quick("Multa", { cuenta: r.id })}>
            Multar
          </button>
          <button onClick={() => quick("Informe", { cuenta: r.id })}>
            Informe
          </button>
        </div>
      );
    if (police && r.kind === "Norma IC")
      return (
        <div>
          <button onClick={() => quick("Multa", { artículo: r.id })}>
            Aplicar a multa
          </button>
          <button onClick={() => quick("Detención", { artículo: r.id })}>
            Aplicar a arresto
          </button>
        </div>
      );
    if (!police && selected.title === "Personas y empresas")
      return (
        <button onClick={() => open("case", { cuenta: r.id })}>
          Abrir expediente
        </button>
      );
    if (!police && r.kind === "Expediente" && r.status === "Abierto")
      return (
        <div>
          {[
            "Orden de detención",
            "Orden de registro",
            "Sentencia",
            "Citación",
            "Cerrar caso",
          ].map((tipo) => (
            <button
              key={tipo}
              onClick={() => open("order" + r.id, { tipo }, tipo)}
            >
              {tipo}
            </button>
          ))}
        </div>
      );
  };
  return (
    <div className="mdt">
      <div className="mdtTop">
        {police ? <Shield /> : <Scale />}
        <div>
          <small>{police ? "PDA POLICIAL" : "PODER JUDICIAL"} / SBRP</small>
          <h3>
            {police
              ? badge?.rows
                  .map((r: Item) => r.title + " · " + r.placa)
                  .join(" / ")
              : "Gestión de expedientes"}
          </h3>
        </div>
        <button
          className="pending"
          onClick={() => select("Órdenes pendientes")}
        >
          <ScrollText size={17} />
          {byName("Órdenes pendientes")?.rows.length || 0} pendientes
        </button>
      </div>
      <div className="shortcuts">
        {police ? (
          <>
            <button onClick={() => quick("Detención")}>
              <UserRoundCheck />
              Arresto
            </button>
            <button onClick={() => quick("Multa")}>
              <Receipt />
              Multa
            </button>
            <button onClick={() => quick("Denuncia")}>
              <FilePenLine />
              Denuncia
            </button>
            <button onClick={() => open("report")}>
              <ClipboardList />
              Otra actuación
            </button>
          </>
        ) : (
          forms
            .filter((f) => !f.at)
            .map((f) => (
              <button key={f.code} onClick={() => launch(f)}>
                {f.label}
              </button>
            ))
        )}
      </div>
      <div className="mdtMain">
        <div className="mdtMenu">
          {tabs.map((t) => {
            const Icon = icons[t.title] || ClipboardList;
            return (
              <button
                key={t.title}
                aria-pressed={selected === t}
                onClick={() => select(t.title)}
              >
                <Icon size={16} />
                {t.title}
                <span>{t.rows.length}</span>
              </button>
            );
          })}
        </div>
        <div className="mdtPage" key={selected?.title}>
          {selected?.title === "Código penal IC" && (
            <p>
              Normativa de rol · Los artículos provisionales están pendientes de
              aprobación por SBRP.
            </p>
          )}
          {selected && render(selected, extras)}
        </div>
      </div>
    </div>
  );
}
export function PoliceForm({ dialog, parts }: { dialog: Item; parts: Item[] }) {
  const d = dialog.defaults || {};
  const [kind, pick] = useState(d.tipo || "Informe"),
    [term, search] = useState(""),
    [chosen, choose] = useState<number[]>(d.artículo ? [d.artículo] : []),
    [description, describe] = useState("");
  const people =
    parts.find((p) => p.title === "Registro de ciudadanos")?.rows || [];
  const rules: Item[] =
    parts.find((p) => p.title === "Código penal IC")?.rows || [];
  const selected = rules.filter((r) => chosen.includes(r.id));
  const charge = selected.reduce((sum, r) => sum + r.amount, 0);
  const minutes = selected.reduce((sum, r) => sum + r.data.minutos, 0);
  const options = (name: string) =>
    dialog.spec
      .split(",")
      .find((s: string) => s.startsWith(name + ":"))
      ?.split(":")[1]
      .split("|");
  return (
    <>
      {options("cuerpo") && (
        <label>
          Cuerpo
          <select name="cuerpo">
            {options("cuerpo").map((c: string) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        Actuación
        <select name="tipo" value={kind} onChange={(e) => pick(e.target.value)}>
          {options("tipo").map((t: string) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Ciudadano · DNI o nombre
        <select name="cuenta" required defaultValue={d.cuenta || ""}>
          <option disabled value="">
            Selecciona un personaje
          </option>
          {people.map((p: Item) => (
            <option key={p.id} value={p.id}>
              {p.title} · {p.dni} · #{p.id}
            </option>
          ))}
        </select>
      </label>
      <label>
        Código penal IC
        <input
          type="search"
          placeholder="Buscar artículo o infracción"
          value={term}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="chargePicker">
        {rules
          .filter((r) =>
            (r.data.artículo + " " + r.title)
              .toLowerCase()
              .includes(term.toLowerCase()),
          )
          .map((r) => (
            <button
              type="button"
              aria-pressed={chosen.includes(r.id)}
              key={r.id}
              onClick={() =>
                choose(
                  chosen.includes(r.id)
                    ? chosen.filter((i) => i !== r.id)
                    : [...chosen, r.id],
                )
              }
            >
              {r.data.artículo} · {r.title}
              <span>
                {currency(r.amount)} · {r.data.minutos} min
              </span>
            </button>
          ))}
      </div>
      <input type="hidden" name="artículos" value={chosen.join(" ")} />
      {selected.length > 0 && (
        <p>
          {selected.map((r) => r.title).join(" + ")} ·{" "}
          {kind === "Multa" ? currency(charge) : minutes + " min IC"}
        </p>
      )}
      <label>
        Concepto
        <input
          name="motivo"
          required
          maxLength={160}
          value={
            description ||
            selected
              .map((r) => r.title)
              .join(" + ")
              .slice(0, 160)
          }
          onChange={(e) => describe(e.target.value)}
        />
      </label>
      {kind === "Multa" && (
        <label>
          Cantidad (€)
          <input
            key={charge}
            name="importe"
            required
            defaultValue={charge ? (charge / 100).toFixed(2) : ""}
            readOnly={!!charge}
            inputMode="decimal"
          />
        </label>
      )}
      <label>
        Detalles
        <textarea name="descripción" required maxLength={5000} />
      </label>
    </>
  );
}
