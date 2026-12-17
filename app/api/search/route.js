// חיפוש לפי משמעות בשיעורי העיון: השאלה → embedding (Voyage) → הקטעים הקרובים בתמלולים (Supabase, טבלה סגורה).
// התמלולים עצמם לא נחשפים: מוחזר רק השיעור, הדקה, וקטע קצר סביב התוצאה.
// משתני סביבה (Vercel): VOYAGE_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY (המפתח הציבורי - מורשה רק להריץ search_zohar)
export const dynamic = "force-dynamic";

const SNIPPET = 220;
const plain = (s) => s.replace(/[֑-ׇ]/g, "").replace(/\s+/g, " ").trim();

function snippet(text, q) {
  const t = plain(text);
  const words = plain(q).split(" ").filter((w) => w.length > 2);
  let at = -1;
  for (const w of words) { at = t.indexOf(w); if (at >= 0) break; }
  const from = Math.max(0, at < 0 ? 0 : at - 80);
  return (from > 0 ? "…" : "") + t.slice(from, from + SNIPPET) + (from + SNIPPET < t.length ? "…" : "");
}

export async function GET(req) {
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 200);
  if (q.length < 2) return Response.json({ results: [] });
  const { VOYAGE_API_KEY, SUPABASE_URL, SUPABASE_ANON_KEY } = process.env;
  if (!VOYAGE_API_KEY || !SUPABASE_URL || !SUPABASE_ANON_KEY) return Response.json({ error: "החיפוש עדיין לא מוגדר" }, { status: 503 });
  const sb = { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" };
  try {
    const e = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { Authorization: `Bearer ${VOYAGE_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "voyage-4", input: [q], input_type: "query", output_dimension: 1024 }),
    });
    if (!e.ok) throw new Error(`voyage ${e.status}`);
    const vec = (await e.json()).data[0].embedding;
    // החיפוש הראשון אחרי זמן שקט יכול לחרוג ממגבלת הזמן של Supabase (הנתונים עוד לא בזיכרון) - מנסים שוב פעם אחת
    let r;
    for (let attempt = 1; attempt <= 2; attempt++) {
      r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/search_zohar`, {
        method: "POST", headers: sb,
        body: JSON.stringify({ query_embedding: JSON.stringify(vec), query_text: q.length >= 3 ? q : "", match_count: 40 }), // אינדקס המילים (trigram) עובד מ-3 תווים
      });
      if (r.ok || attempt === 2) break;
    }
    if (!r.ok) throw new Error(`supabase ${r.status}`);
    const rows = await r.json();
    // עד 2 תוצאות לשיעור, עד 15 בסך הכל
    const per = {}, hits = [];
    for (const x of rows) {
      if ((per[x.lesson_id] = (per[x.lesson_id] || 0) + 1) > 2) continue;
      hits.push(x);
      if (hits.length >= 15) break;
    }
    return Response.json({
      results: hits.map((x) => ({
        lesson: x.lesson_id,
        start: x.start_sec,
        parasha: x.parasha || "",
        daf: [x.daf, x.page].filter(Boolean).join(" "),
        snippet: snippet(x.text, q),
        score: Math.round(x.score * 1000) / 1000,
      })),
    });
  } catch (err) {
    console.error("search failed:", err.message);
    return Response.json({ error: "החיפוש נכשל, נסו שוב" }, { status: 500 });
  }
}
