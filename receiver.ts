// Только приём учебных заявок. Публичных методов чтения нет.
const plans = ["", "Стартовый", "Бизнес", "VIP", "Индивидуальный"];
const originSite = "https://arsencollab.github.io";

export async function receive(request: Request, db?: D1Database) {
  const origin = request.headers.get("Origin") || "";
  const allowed = origin === originSite || /^http:\/\/(127\.0\.0\.1|localhost):4173$/.test(origin);
  const headers = new Headers({"Vary":"Origin", "Cache-Control":"no-store"});
  if (allowed) headers.set("Access-Control-Allow-Origin", origin);
  const fail = (status: number) => Response.json({ok: false}, {status, headers});
  if (request.method === "OPTIONS" && allowed) {
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    return new Response(null, {status:204, headers});
  }
  if (request.method !== "POST") return fail(405);
  if (!allowed) return fail(403);
  if (!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded")) return fail(415);
  if (Number(request.headers.get("Content-Length")) > 24576) return fail(413);
  if (!db) return fail(503);
  try {
    const body = await request.text();
    if (body.length > 24576) return fail(413);
    const data = new URLSearchParams(body);
    const get = (key: string) => (data.get(key) || "").trim();
    const name = get("name"), phone = get("phone"), email = get("email");
    const plan = get("plan"), comment = get("comment"), ticket = get("ticket");
    const digits = phone.replace(/\D/g, "");
    if (!name || name.length > 80 || /[\u0000-\u001f]/.test(name)
        || !/^[0-9 +()\-]{7,25}$/.test(phone) || digits.length < 7 || digits.length > 15
        || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 150
        || comment.length > 1500 || !plans.includes(plan) || get("consent") !== "yes"
        || !/^[0-9a-f]{32}$/.test(ticket)) return fail(422);
    // Повторная попытка после потери связи не должна создавать дубль.
    const writes = await db.batch([
      db.prepare("INSERT INTO requests(ticket,name,phone,email,comment,plan,consent) VALUES(?,?,?,?,?,?,1) ON CONFLICT(ticket) DO NOTHING")
        .bind(ticket, name, phone, email, comment, plan),
      db.prepare("DELETE FROM requests WHERE created < datetime('now','-1 day') OR id NOT IN (SELECT id FROM requests ORDER BY id DESC LIMIT 100)")
    ]);
    if (!writes.every((op) => op.success)) return fail(503);
    return Response.json({ok:true, number: ticket.slice(0, 10).toUpperCase()}, {status:201, headers});
  } catch {
    return fail(503);
  }
}
