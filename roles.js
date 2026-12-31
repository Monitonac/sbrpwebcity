// IDs de Discord como texto: exceden la precisión de Number.
export const guildId = "907442123123601408";
export const guildRoles = Object.freeze({
  "1588135955536150547": { rights: ["justicia"] },
  "1467579157096562911": { rights: ["gobierno", "hacienda"] },
  "1000484335859798066": {
    rights: ["policía"],
    force: "Mossos d'Esquadra",
    prefix: "ME",
  },
  "1492675912058273842": {
    rights: ["policía"],
    force: "Cuerpo Nacional de Policía",
    prefix: "CNP",
  },
  "1501182905416679555": { rights: ["dirección empresarial"] },
  "1401658101765111848": {
    rights: ["policía"],
    force: "Guardia Urbana de Barcelona",
    prefix: "GUB",
  },
  "1275563945024946239": { rights: ["general"] },
});
export const internal = [
  "economía",
  "personajes",
  "empresas",
  "organismos",
  "sistemas",
  "auditor",
];
export function permissions(ids) {
  const matches = ids
    .filter((id) => typeof id === "string" && Object.hasOwn(guildRoles, id))
    .map((id) => guildRoles[id]);
  return {
    roles: [...new Set(matches.flatMap((m) => m.rights))],
    forces: matches
      .filter((m) => m.force)
      .map(({ force, prefix }) => ({ force, prefix })),
  };
}
export async function membership(
  token,
  guild,
  uid,
  request = fetch,
  fail = () => null,
) {
  if (!/^\d{17,20}$/.test(guild) || !token) return null;
  const r = await request(
    "https://discord.com/api/v10/users/@me/guilds/" + guild + "/member",
    {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(8000),
    },
  );
  if (!r.ok) {
    const errors = {
      401: "Tu sesión de Discord ha caducado. Vuelve a entrar con Discord.",
      403: "Discord ha denegado la consulta de miembro. Autoriza el acceso a la información de miembro del servidor.",
      404:
        "Discord no encuentra a esta cuenta en el servidor " +
        guild +
        ". Comprueba la cuenta elegida y el ID del servidor.",
      429: "Discord ha limitado las consultas. Espera un momento antes de volver a intentarlo.",
    };
    return fail(
      errors[r.status] ||
        "Discord no ha podido consultar el servidor. Inténtalo más tarde.",
      r.status,
      Number(r.headers?.get("retry-after")) || 15,
    );
  }
  const m = await r.json();
  if (m.pending)
    return fail(
      "Completa la verificación de miembro en Discord antes de entrar.",
    );
  if (!Array.isArray(m.roles) || (m.user && m.user.id !== uid))
    return fail("Discord no ha podido confirmar los roles de esta cuenta.");
  return {
    ...permissions(m.roles),
    verified: {
      guild,
      roleCount: m.roles.length,
      matched: m.roles.filter(
        (role) => typeof role === "string" && Object.hasOwn(guildRoles, role),
      ),
    },
  };
}
