"use client";

import { useState } from "react";
import Link from "next/link";
import { theme } from "@/config/theme";

const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const EXAMPLES = ["מה הרב אומר על ייסורים", "גלגול נשמות", "מתן תורה וזוהמת הנחש", "הרמ״ק על לבוש המלאכים"];

export default function SearchPage() {
  const [q, setQ] = useState("");
  const [state, setState] = useState({ loading: false, results: null, error: "" });

  async function run(query) {
    const text = (query ?? q).trim();
    if (text.length < 2) return;
    setQ(text);
    setState({ loading: true, results: null, error: "" });
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(text)}`);
      const j = await r.json();
      setState({ loading: false, results: j.results || [], error: j.error || "" });
    } catch {
      setState({ loading: false, results: null, error: "החיפוש נכשל, נסו שוב" });
    }
  }

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>חיפוש בשיעורי העיון</h1>
      <p style={styles.sub}>כתבו נושא, שאלה או מושג – ונמצא את השיעורים והדקה שבה הרב מדבר על זה.</p>

      <form onSubmit={(e) => { e.preventDefault(); run(); }} style={styles.form}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="למשל: מה הרב אומר על ייסורים" style={styles.input} aria-label="חיפוש" />
        <button type="submit" style={styles.button} disabled={state.loading}>{state.loading ? "מחפש…" : "חיפוש"}</button>
      </form>

      {!state.results && !state.loading && (
        <div style={styles.examples}>
          {EXAMPLES.map((x) => (
            <button key={x} type="button" onClick={() => run(x)} style={styles.chip}>{x}</button>
          ))}
        </div>
      )}

      {state.error && <p style={styles.error}>{state.error}</p>}
      {state.results && !state.results.length && !state.error && <p style={styles.sub}>לא נמצאו תוצאות.</p>}

      <div>
        {state.results?.map((x, i) => (
          <Link key={i} href={`/shiur/iyun/${x.lesson}?t=${x.start}`} style={styles.card}>
            <div style={styles.meta}>
              <strong>{x.parasha ? `פרשת ${x.parasha}` : `שיעור ${x.lesson}`}</strong>
              {x.daf && <span> · דף {x.daf}</span>}
              <span style={styles.time}>▶ {fmt(x.start)}</span>
            </div>
            <div style={styles.snippet}>{x.snippet}</div>
          </Link>
        ))}
      </div>
      {state.results?.length > 0 && <p style={styles.note}>הקטעים מבוססים על תמלול אוטומטי של השיעור, וייתכנו בהם שגיאות.</p>}
    </div>
  );
}

const styles = {
  container: { maxWidth: 760, margin: "0 auto", padding: "24px 16px", direction: "rtl" },
  title: { color: theme.colors.darkText, fontSize: "1.6rem", marginBottom: 6 },
  sub: { color: "#555", marginBottom: 16 },
  form: { display: "flex", gap: 8, marginBottom: 14 },
  input: { flex: 1, padding: "12px 14px", fontSize: "1rem", border: "1px solid #ccd", borderRadius: theme.radius.button },
  button: { padding: "0 20px", background: theme.colors.primary, color: "#fff", border: 0, borderRadius: theme.radius.button, fontWeight: 600, cursor: "pointer" },
  examples: { display: "flex", flexWrap: "wrap", gap: 8 },
  chip: { padding: "6px 12px", background: "#eef5fb", border: "1px solid #cfe3f3", borderRadius: 20, cursor: "pointer", color: theme.colors.darkText },
  error: { color: "#b00020" },
  card: { display: "block", padding: "14px 16px", marginBottom: 10, background: "#fff", border: "1px solid #e3e8ee", borderRadius: theme.radius.card, textDecoration: "none", color: theme.colors.darkText },
  meta: { display: "flex", gap: 6, alignItems: "baseline", marginBottom: 6 },
  time: { marginInlineStart: "auto", color: theme.colors.primary, fontWeight: 600 },
  snippet: { color: "#444", lineHeight: 1.6, fontSize: "0.95rem" },
  note: { color: "#888", fontSize: "0.85rem", marginTop: 12 },
};
