import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";

const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

function authorized(req) {
  const expected = process.env.PROF_PASSWORD || "";
  if (!expected) return "missing";
  const got = req.headers.get("x-prof-key") || "";
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();

export default async (req) => {
  const auth = authorized(req);
  if (auth === "missing") return json({ error: "PROF_PASSWORD não configurada no Netlify" }, 500);
  if (!auth) return json({ error: "Senha incorreta" }, 401);

  const store = getStore("resultados");

  if (req.method === "DELETE") {
    const { blobs } = await store.list();
    await Promise.all(blobs.map((x) => store.delete(x.key)));
    return json({ ok: true, removed: blobs.length });
  }

  if (req.method !== "GET") return json({ error: "Método não permitido" }, 405);

  const { blobs } = await store.list();
  const items = (await Promise.all(blobs.map((x) => store.get(x.key, { type: "json" })))).filter(Boolean);

  // só a primeira tentativa de cada grupo vale para o pódio
  items.sort((a, b) => a.finishedAt - b.finishedAt);
  const seen = new Set();
  for (const it of items) {
    const k = norm(it.group);
    it.extra = seen.has(k);
    seen.add(k);
  }

  items.sort((a, b) => a.scoreMs - b.scoreMs || a.hints - b.hints || a.finishedAt - b.finishedAt);
  return json({ items });
};

export const config = { path: "/api/ranking" };
