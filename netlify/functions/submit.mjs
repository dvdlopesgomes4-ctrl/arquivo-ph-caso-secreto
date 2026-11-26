import { getStore } from "@netlify/blobs";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export default async (req) => {
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  let b;
  try {
    b = await req.json();
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }

  const id = String(b.id || "");
  if (!/^[a-z0-9-]{8,60}$/i.test(id)) return json({ error: "id inválido" }, 400);

  const group = String(b.group || "Grupo sem nome").trim().slice(0, 40) || "Grupo sem nome";
  const names = (Array.isArray(b.names) ? b.names : [])
    .map((n) => String(n).trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 6);
  const timeMs = Math.round(Number(b.timeMs));
  const hints = Math.round(Number(b.hints));
  const errors = Math.round(Number(b.errors)) || 0;

  if (!Number.isFinite(timeMs) || timeMs < 20000 || timeMs > 6 * 3600 * 1000)
    return json({ error: "tempo inválido" }, 400);
  if (!Number.isFinite(hints) || hints < 0 || hints > 60) return json({ error: "dicas inválidas" }, 400);

  const store = getStore("resultados");
  // reenvio do mesmo id não duplica nem sobrescreve
  const existing = await store.get(id);
  if (existing) return json({ ok: true, duplicate: true });

  const rec = {
    id,
    group,
    names,
    timeMs,
    hints,
    errors: Math.max(0, Math.min(errors, 9999)),
    scoreMs: timeMs + hints * 30000,
    finishedAt: Date.now(),
  };
  await store.setJSON(id, rec);
  return json({ ok: true });
};

export const config = { path: "/api/submit" };
