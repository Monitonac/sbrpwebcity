import { useState, useRef } from "react";
import {
  UserRoundPlus,
  ArrowRight,
  ImagePlus,
  ChevronsRight,
  Check,
  IdCard,
  X,
  Camera,
  LoaderCircle,
} from "lucide-react";
import "./characters.css";

type Character = {
  id: number;
  name: string;
  data: {
    plaza: number;
    foto: string;
    dni: string;
    nacimiento: string;
    nacionalidad: string;
  };
};
const currentDate = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" });
export function age(birth: string) {
  const today = currentDate();
  if (!birth || birth > today || birth < "1900-01-01") return "—";
  return (
    Number(today.slice(0, 4)) -
    Number(birth.slice(0, 4)) -
    Number(today.slice(5) < birth.slice(5))
  );
}

export function PhotoField({
  onBusy,
  attachment = false,
}: {
  onBusy?: (busy: boolean) => void;
  attachment?: boolean;
}) {
  const [photo, preview] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function read(image: File) {
    wait(true);
    onBusy?.(true);
    fail("");
    preview("");
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(image.type) ||
        image.size > 12 * 1024 * 1024
      )
        throw Error();
      const bitmap = await createImageBitmap(image);
      try {
        const side = Math.min(bitmap.width, bitmap.height);
        if (side < 32 || bitmap.width * bitmap.height > 50000000) throw Error();
        const canvas = document.createElement("canvas");
        const ratio = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
        canvas.width = attachment ? Math.round(bitmap.width * ratio) : 448;
        canvas.height = attachment ? Math.round(bitmap.height * ratio) : 448;
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#122237";
        ctx.fillRect(0, 0, 448, 448);
        ctx.imageSmoothingQuality = "high";
        if (attachment)
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        else
          ctx.drawImage(
            bitmap,
            (bitmap.width - side) / 2,
            (bitmap.height - side) / 2,
            side,
            side,
            0,
            0,
            448,
            448,
          );
        let encoded = canvas.toDataURL("image/jpeg", 0.86);
        if (attachment && encoded.length > 410000)
          encoded = canvas.toDataURL("image/jpeg", 0.58);
        if (encoded.length > 410000) throw Error();
        preview(encoded);
      } finally {
        bitmap.close();
      }
    } catch {
      fail(
        "No se pudo leer la imagen. Elige un JPG, PNG o WebP de hasta 12 MB.",
      );
      if (file.current) file.current.value = "";
    } finally {
      wait(false);
      onBusy?.(false);
    }
  }
  return (
    <div className="uploadBox">
      <input
        type="hidden"
        name={attachment ? "imagen" : "foto"}
        value={photo}
      />
      <label className="imagePicker">
        <input
          ref={file}
          type="file"
          aria-label={
            attachment ? "Imagen de la publicación" : "Foto del personaje"
          }
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          required={!attachment}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void read(f);
            else preview("");
          }}
        />
        {photo ? (
          <img src={photo} alt="Vista previa del personaje" />
        ) : busy ? (
          <LoaderCircle />
        ) : (
          <ImagePlus size={34} />
        )}
        <span>
          <Camera size={16} />{" "}
          {photo ? "Cambiar foto" : busy ? "Preparando…" : "Subir foto"}
        </span>
      </label>
      <small>
        {attachment ? "Imagen opcional" : "Foto obligatoria"} · JPG, PNG o WebP
        · 12 MB máx.
      </small>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

type Props = {
  mine: Character[];
  choose: (id: number) => void;
  save: (fields: Record<string, string>, op: string) => Promise<void>;
  access: React.ReactNode;
};
export default function Characters({ mine, choose, save, access }: Props) {
  const [slot, edit] = useState(0),
    [birthday, date] = useState(""),
    [busy, wait] = useState(false),
    [reading, loading] = useState(false),
    [error, fail] = useState("");
  const key = useRef("");
  const close = () => {
    edit(0);
    date("");
    fail("");
    loading(false);
  };
  return (
    <div className="roster">
      <div className="slots">
        <div className="kicker">
          <span />
          SBRP &nbsp; / &nbsp; IDENTIDAD
        </div>
        <h1>
          Elige tu <span>personaje</span>
        </h1>
        <div className="slotGrid">
          {[1, 2].map((n) => {
            const a = mine.find((c) => c.data.plaza === n);
            return (
              <section
                className={"slot slot" + n}
                key={n}
                aria-label={"Personaje " + n}
              >
                <div className="slotTitle">
                  <strong>Personaje 0{n}</strong>
                  <small>{a ? "Registrado" : "Disponible"}</small>
                </div>
                {a ? (
                  <>
                    <div className="slotBody">
                      {a.data.foto ? (
                        <img
                          className="portrait"
                          src={a.data.foto}
                          alt={a.name}
                        />
                      ) : (
                        <IdCard size={72} />
                      )}
                      <h2>{a.name}</h2>
                      <p>
                        {a.data.nacionalidad} · {age(a.data.nacimiento)} años
                      </p>
                      <small>DNI &nbsp; {a.data.dni}</small>
                    </div>
                    <button
                      className="person slotAction"
                      onClick={() => choose(a.id)}
                    >
                      Entrar con {a.name}
                      <ChevronsRight />
                    </button>
                  </>
                ) : (
                  <>
                    <div className="slotBody">
                      <div className="slotEmpty">
                        <UserRoundPlus size={48} strokeWidth={1.4} />
                      </div>
                      <h2>Plaza libre</h2>
                      <p>
                        Crea una identidad con su propia cuenta bancaria y sus
                        documentos.
                      </p>
                    </div>
                    <button
                      className="slotAction"
                      onClick={() => {
                        key.current = crypto.randomUUID();
                        edit(n);
                      }}
                    >
                      Crear personaje {n}
                      <ArrowRight size={20} />
                    </button>
                  </>
                )}
              </section>
            );
          })}
        </div>
        {access}
      </div>
      {slot !== 0 && (
        <div className={"overlay slot" + slot}>
          <form
            className="identityForm"
            role="dialog"
            aria-modal="true"
            aria-label={"Crear personaje " + slot}
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy || reading) return;
              const fields = Object.fromEntries(
                new FormData(e.currentTarget),
              ) as Record<string, string>;
              if (!fields.foto) {
                fail("Selecciona una foto para este personaje.");
                return;
              }
              wait(true);
              fail("");
              try {
                await save({ ...fields, plaza: String(slot) }, key.current);
                close();
              } catch (err: any) {
                fail(err.message);
              } finally {
                wait(false);
              }
            }}
          >
            <button
              className="close"
              type="button"
              aria-label="Cancelar"
              disabled={busy}
              onClick={close}
            >
              <X />
            </button>
            <small>REGISTRO CIVIL &nbsp; / &nbsp; SBRP</small>
            <h2>Personaje 0{slot}</h2>
            <div className="identityGrid">
              <PhotoField onBusy={loading} />
              <div>
                <label>
                  Nombre y apellidos IC
                  <input
                    autoFocus
                    autoComplete="off"
                    name="nombre"
                    required
                    maxLength={100}
                    pattern=".*\S.*"
                    placeholder="Nombre del personaje"
                  />
                </label>
                <label>
                  Fecha de nacimiento
                  <input
                    name="nacimiento"
                    required
                    type="date"
                    min="1900-01-01"
                    max={currentDate()}
                    value={birthday}
                    onChange={(e) => date(e.target.value)}
                  />
                </label>
                <div className="age">
                  Edad <strong>{age(birthday)} años</strong>
                </div>
                <label>
                  Nacionalidad
                  <input
                    name="nacionalidad"
                    required
                    autoComplete="off"
                    maxLength={80}
                    pattern=".*\S.*"
                    placeholder="Nacionalidad IC"
                  />
                </label>
              </div>
            </div>
            {error && (
              <p className="formFailure" role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="slotAction"
              disabled={busy || reading}
            >
              {busy ? "Guardando…" : "Guardar personaje " + slot}
              <Check size={18} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
