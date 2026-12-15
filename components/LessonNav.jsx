"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PARASHA_ORDER } from "@/utils/parashot";

const pageLabel = (page) =>
  page === "א" ? 'ע"א' : page === "ב" ? 'ע"ב' : page ?? "";

const lessonLabel = (l) =>
  `${l.section ? `${l.section} · ` : ""}דף ${l.daf} ${pageLabel(l.page)}${l.par ? ` · פסקה ${l.par}` : ""}`;

const clean = (v) => String(v || "").trim().replace(/\s+/g, " ");

/* ניווט לשיעור קודם / הבא, ו"מעבר לשיעור" (פרשה ← דף) לדילוג לכל שיעור.
   ברירת המחדל (עוד לפני שהרשימה נטענה) היא pageid±1, ואז מחשבים את השכנים
   האמיתיים מתוך רשימת השיעורים (קטנה ושמורה בקאש) - כך מדלגים על מספרים
   חסרים ולא מציגים כפתור "הבא" בשיעור האחרון. */
export default function LessonNav({ type, pageid }) {
  const current = Number(pageid);
  const router = useRouter();
  const [lessons, setLessons] = useState([]); // כל השיעורים, מהישן לחדש
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpParasha, setJumpParasha] = useState("");
  const [nav, setNav] = useState({
    prev: { pageid: current - 1 },
    next: { pageid: current + 1 },
  });

  // בתצוגה מקדימה של הדף החדש (?preview=...) - להישאר בה גם בשיעור הבא/הקודם
  const [query, setQuery] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("preview");
    if (p) setQuery(`?preview=${encodeURIComponent(p)}`);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetch(`/api/${type}`)
      .then((res) => res.json())
      .then(({ items = [] }) => {
        if (cancelled || !items.length) return;

        const sorted = items
          .filter((i) => i.pageid != null)
          .sort((a, b) => Number(a.pageid) - Number(b.pageid));
        const prev = sorted.findLast((i) => Number(i.pageid) < current) ?? null;
        const next = sorted.find((i) => Number(i.pageid) > current) ?? null;
        setNav({ prev, next });
        setLessons(sorted);
        setJumpParasha(clean(sorted.find((i) => Number(i.pageid) === current)?.parasha));

        // "לשיעור הבא" בדף הבית צריך את המספר האמיתי ולא +1
        try {
          const last = JSON.parse(localStorage.getItem("lastLesson") || "null");
          if (last && last.type === type && last.currentId === current) {
            localStorage.setItem(
              "lastLesson",
              JSON.stringify({ ...last, nextId: next?.pageid ?? null }),
            );
          }
        } catch {}
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [type, current]);

  const parashiot = [...new Set(lessons.map((l) => clean(l.parasha)))]
    .filter((p) => PARASHA_ORDER.includes(p))
    .sort((a, b) => PARASHA_ORDER.indexOf(a) - PARASHA_ORDER.indexOf(b));
  const inParasha = lessons.filter((l) => clean(l.parasha) === jumpParasha);

  return (
    <>
    <div style={styles.navWrapper}>
      {nav.prev ? (
        <Link href={`/shiur/${type}/${nav.prev.pageid}${query}`} style={styles.navButton}>
          → שיעור קודם
          {nav.prev.daf && <span style={styles.sub}>{lessonLabel(nav.prev)}</span>}
        </Link>
      ) : (
        <span style={{ ...styles.navButton, ...styles.disabled }}>זה השיעור הראשון</span>
      )}

      {nav.next ? (
        <Link
          href={`/shiur/${type}/${nav.next.pageid}${query}`}
          style={{ ...styles.navButton, ...styles.nextButton }}
        >
          שיעור הבא ←
          {nav.next.daf && <span style={styles.sub}>{lessonLabel(nav.next)}</span>}
        </Link>
      ) : (
        <span style={{ ...styles.navButton, ...styles.disabled }}>
          זה השיעור האחרון שעלה
        </span>
      )}
    </div>

    {lessons.length > 0 && (
      <div style={styles.jumpWrapper}>
        <button
          type="button"
          style={{ ...styles.jumpToggle, ...(jumpOpen ? styles.jumpToggleOpen : null) }}
          aria-expanded={jumpOpen}
          onClick={() => setJumpOpen((o) => !o)}
        >
          {/* אייקון רשימה */}
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
            <path d="M9 6h11M9 12h11M9 18h11" />
            <circle cx="4.5" cy="6" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="12" r="1.2" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="18" r="1.2" fill="currentColor" stroke="none" />
          </svg>
          מעבר לשיעור אחר
          <svg
            width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
            style={{ transition: "transform .2s", transform: jumpOpen ? "rotate(180deg)" : "none" }}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
        {jumpOpen && (
          <div style={styles.jumpRow}>
            <select
              style={styles.select}
              aria-label="פרשה"
              value={jumpParasha}
              onChange={(e) => setJumpParasha(e.target.value)}
            >
              <option value="">בחר פרשה</option>
              {parashiot.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
            <select
              style={styles.select}
              aria-label="שיעור"
              value={inParasha.some((l) => Number(l.pageid) === current) ? String(current) : ""}
              disabled={!jumpParasha}
              onChange={(e) => e.target.value && router.push(`/shiur/${type}/${e.target.value}${query}`)}
            >
              <option value="">בחר דף</option>
              {inParasha.map((l) => (
                <option key={l.pageid} value={String(l.pageid)}>
                  {lessonLabel(l)}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
    )}
    </>
  );
}

const styles = {
  navWrapper: {
    display: "flex",
    gap: 12,
    marginBottom: 12,
    flexWrap: "wrap",
  },

  navButton: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: "12px 16px",
    borderRadius: 12,
    background: "#f0f4fa",
    color: "#0a3a75",
    fontSize: 16,
    fontWeight: 600,
    textDecoration: "none",
    border: "1px solid #d0d8e8",
  },

  nextButton: {
    background: "#0a3a75",
    color: "white",
    border: "1px solid #0a3a75",
  },

  jumpWrapper: {
    marginBottom: 30,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 10,
  },

  jumpToggle: {
    width: "100%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: "11px 16px",
    borderRadius: 12,
    background: "white",
    color: "#0a3a75",
    border: "1.5px dashed #9fb3d1",
    fontSize: 16,
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },

  jumpToggleOpen: {
    background: "#f0f4fa",
    border: "1.5px solid #0a3a75",
  },

  jumpRow: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
    justifyContent: "center",
    width: "100%",
  },

  select: {
    flex: "1 1 160px",
    maxWidth: 260,
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid #ccc",
    fontSize: 16,
    background: "white",
    cursor: "pointer",
  },

  disabled: {
    opacity: 0.5,
    fontWeight: 500,
  },

  sub: {
    fontSize: 13,
    fontWeight: 400,
    opacity: 0.85,
    marginTop: 2,
  },
};
