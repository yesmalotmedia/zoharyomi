// דיווח על טעות בדף המקורות - נשמר באוסף SourceReports ב-Wix, והריצה היומית קוראת ומתקנת.
// המפתח (WIX_REPORT_KEY) נמצא רק בשרת. טקסט שהגולש כותב לא מוצג באתר אף פעם - הוא רק רמז לחיפוש.

const SITE_ID = "90b70ab9-6803-4ea0-b388-183e8c7bd96f";
const KINDS = new Set(["wrong", "missing", "text", "other"]);

// הגבלה פשוטה: עד 10 דיווחים לשעה מאותה כתובת (בזיכרון של השרת - מספיק נגד הצפה בסיסית)
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter((t) => now - t < 3600_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 10;
}

export async function POST(req) {
  const key = process.env.WIX_REPORT_KEY;
  if (!key) return Response.json({ ok: false, error: "not configured" }, { status: 503 });

  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "?";
  if (limited(ip)) return Response.json({ ok: false, error: "too many" }, { status: 429 });

  let b;
  try {
    b = await req.json();
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const lessonId = Number(b?.lessonId);
  const start = Number(b?.start);
  const kind = String(b?.kind || "");
  if (!Number.isFinite(lessonId) || lessonId <= 0 || !KINDS.has(kind)) return Response.json({ ok: false }, { status: 400 });

  const data = {
    lessonId,
    start: Number.isFinite(start) ? Math.round(start) : null,
    sourceTitle: String(b?.sourceTitle || "").slice(0, 200),
    kind,
    note: String(b?.note || "").slice(0, 1000),
    status: "new",
  };

  const r = await fetch("https://www.wixapis.com/wix-data/v2/items", {
    method: "POST",
    headers: { Authorization: key, "wix-site-id": SITE_ID, "Content-Type": "application/json" },
    body: JSON.stringify({ dataCollectionId: "SourceReports", dataItem: { data } }),
  });
  if (!r.ok) return Response.json({ ok: false }, { status: 502 });
  return Response.json({ ok: true });
}
