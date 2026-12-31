// Cache privada por sesión. Las escrituras institucionales siempre consultan Discord.
export function verifier(lookup, now = Date.now) {
  const cache = new Map(),
    pending = new Map();
  function seed(key, result) {
    if (cache.size >= 1000) cache.delete(cache.keys().next().value);
    cache.set(key, { result, at: now() });
  }
  async function verify(key, session, input) {
    const previous = cache.get(key);
    const selection =
      !input.actor && (!input.action || input.action === "Inicio/new");
    const ttl =
      !input.action && input.fresh
        ? 3000
        : selection
          ? 300000
          : input.action
            ? 0
            : 45000;
    if (previous && now() - previous.at < ttl) return previous.result;
    if (pending.has(key)) return pending.get(key);
    const job = lookup(session.token, session.uid)
      .then((result) => {
        seed(key, result);
        return result;
      })
      .catch((error) => {
        if (!error.temporary) cache.delete(key);
        throw error;
      })
      .finally(() => pending.delete(key));
    pending.set(key, job);
    return job;
  }
  return { seed, verify };
}
