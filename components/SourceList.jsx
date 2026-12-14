"use client";

/* לשונית "דפי מקורות": כל המקורות שהרב הביא בשיעור, לפי הסדר -
   שם המקור, האם הרב קורא ממנו או רק מזכיר/מצטט, הזמן בשיעור (לחיצה מקפיצה את הסרטון), והטקסט כשיש.
   מתחתיה (בלשונית עצמה) מוצג צילום דף המקורות, כשיש. */

const formatTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

// דף ידני (בלי kind): "mentioned" = הזכרה, אחרת קריאה
const kindOf = (s) => s.kind || (s.status === "mentioned" ? "mention" : "reading");
const KIND = { reading: "הרב קורא", quote: "הרב מצטט", mention: "הרב מזכיר" };

const textOf = (s) => (s.segments ? s.segments.join(" ") : s.parts ? s.parts.map((p) => p.t).join(" ") : s.text) || "";

export default function SourceList({ list, onSeek, bookClass }) {
  if (!list?.length) return null;
  return (
    <section style={styles.wrap} aria-labelledby="sources-title">
      <h2 id="sources-title" style={styles.title}>
        מקורות שהרב הביא בשיעור
      </h2>
      <ol style={styles.list}>
        {list.map((s, i) => {
          const kind = kindOf(s);
          const text = textOf(s);
          return (
            <li key={i} style={styles.item}>
              <div style={styles.head}>
                <button type="button" onClick={() => onSeek(s.start)} style={styles.time} aria-label={`מעבר לדקה ${formatTime(s.start)} בשיעור`}>
                  ▶ {formatTime(s.start)}
                </button>
                <span style={kind === "reading" ? styles.kindRead : styles.kindLight}>{KIND[kind]}</span>
                <span style={styles.name}>
                  {s.link ? (
                    <a href={s.link} target="_blank" rel="noopener noreferrer" style={styles.link}>
                      {s.he || s.title}
                    </a>
                  ) : (
                    s.he || s.title
                  )}
                </span>
              </div>
              {s.he && s.title && <div style={styles.subject}>{s.title}</div>}
              {/* מקור משוער (הרב לא ציין מראה מקום) - ההערה מוצגת גם כשיש טקסט */}
              {text && s.guess && s.note && <div style={styles.note}>{s.note}</div>}
              {text ? (
                kind === "reading" ? (
                  <p className={bookClass} style={styles.text}>{text}</p>
                ) : (
                  <details style={styles.details}>
                    <summary style={styles.summary}>הטקסט של המקור</summary>
                    <p className={bookClass} style={{ ...styles.text, ...styles.lightText }}>{text}</p>
                  </details>
                )
              ) : (
                s.note && <div style={styles.note}>{s.note}</div>
              )}
            </li>
          );
        })}
      </ol>
      <div style={styles.foot}>הרשימה נבנית אוטומטית מהשיעור, וייתכנו בה טעויות. הטקסטים מתוך ספריא ואוצריא.</div>
    </section>
  );
}

const styles = {
  wrap: { background: "#fff", border: "1px solid #e3e6ec", borderRadius: 14, padding: "22px 18px", marginBottom: 24 },
  title: { fontSize: 21, color: "#0a3a75", margin: "0 0 16px" },
  list: { listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 18 },
  item: { display: "grid", gap: 6, paddingBottom: 16, borderBottom: "1px solid #eef0f4" },
  head: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 },
  time: {
    border: "none",
    background: "#e7edf6",
    color: "#0a3a75",
    borderRadius: 8,
    padding: "4px 10px",
    fontSize: 14,
    fontWeight: 700,
    cursor: "pointer",
    fontVariantNumeric: "tabular-nums",
    direction: "ltr",
  },
  kindRead: { background: "#0a3a75", color: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12.5, fontWeight: 700 },
  kindLight: { border: "1px solid #9aa6b8", color: "#4a5568", borderRadius: 999, padding: "1px 9px", fontSize: 12.5, fontWeight: 600 },
  name: { fontWeight: 700, fontSize: 16.5 },
  link: { color: "#0a3a75" },
  subject: { color: "#4a5568", fontSize: 14.5 },
  text: { margin: "4px 0 0", fontSize: 18, lineHeight: 1.75, whiteSpace: "pre-wrap" },
  lightText: { color: "#3d4553", fontSize: 17 },
  details: { marginTop: 2 },
  summary: { cursor: "pointer", color: "#0a3a75", fontSize: 14, fontWeight: 600 },
  note: { color: "#8a6d1f", background: "#fdf6e3", borderRadius: 8, padding: "6px 10px", fontSize: 14 },
  foot: { marginTop: 16, color: "#6b7280", fontSize: 13 },
};
