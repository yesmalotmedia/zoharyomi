"use client";

import { useEffect, useRef, useState } from "react";
import { PARASHA_ORDER } from "@/utils/parashot";

export default function SearchFilters({ lessons, onResults }) {
  const [parasha, setParasha] = useState("");
  const [daf, setDaf] = useState("");

  // onResults נוצר מחדש בכל רינדור של ההורה - שומרים ב-ref כדי לא להיכנס ללולאה
  const onResultsRef = useRef(onResults);
  useEffect(() => {
    onResultsRef.current = onResults;
  });

  const hasLessons = Array.isArray(lessons) && lessons.length > 0;

  // ניקוי מחרוזות
  const clean = (v) =>
    String(v || "")
      .trim()
      .replace(/\s+/g, " ");

  // -------------------------
  // סדר כרונולוגי של פרשות
  // -------------------------
  // סדר הפרשות: utils/parashot.js

  // -------------------------
  // המרת דף עברי → מספר (כל גודל)
  // -------------------------
  const HEBREW_VALUES = {
    א: 1,
    ב: 2,
    ג: 3,
    ד: 4,
    ה: 5,
    ו: 6,
    ז: 7,
    ח: 8,
    ט: 9,
    י: 10,
    כ: 20,
    ל: 30,
    מ: 40,
    נ: 50,
    ס: 60,
    ע: 70,
    פ: 80,
    צ: 90,
    ק: 100,
    ר: 200,
    ש: 300,
    ת: 400,
  };

  const dafToIndex = (str) =>
    clean(str)
      .split("")
      .reduce((sum, ch) => sum + (HEBREW_VALUES[ch] || 0), 0);

  // -------------------------
  // רשימת פרשות — לפי סדר
  // -------------------------
  const parashiot = hasLessons
    ? Array.from(new Set(lessons.map((l) => clean(l.parasha))))
        .filter((p) => PARASHA_ORDER.includes(p))
        .sort((a, b) => PARASHA_ORDER.indexOf(a) - PARASHA_ORDER.indexOf(b))
    : [];

  // -------------------------
  // דפים — מיון עברי מלא
  // -------------------------
  const dafim =
    parasha && hasLessons
      ? Array.from(
          new Set(
            lessons
              .filter((l) => clean(l.parasha) === clean(parasha))
              .map((l) => clean(l.daf))
          )
        ).sort((a, b) => dafToIndex(a) - dafToIndex(b))
      : [];

  // -------------------------
  // סינון תוצאות
  // -------------------------
  useEffect(() => {
    if (!hasLessons) return;

    let filtered = lessons;

    if (parasha)
      filtered = filtered.filter((l) => clean(l.parasha) === clean(parasha));

    if (daf) filtered = filtered.filter((l) => clean(l.daf) === clean(daf));

    // בלי סינון: החדש למעלה. עם פרשה: לפי סדר הלימוד, מתחילת הפרשה -
    // אחרת רואים רק את 10 האחרונים ונראה כאילו הפרשה מתחילה באמצע
    const dir = parasha ? 1 : -1;
    filtered = [...filtered].sort(
      (a, b) => dir * (Number(a.pageid) - Number(b.pageid)),
    );

    onResultsRef.current(filtered);
  }, [parasha, daf, lessons, hasLessons]);

  if (!hasLessons) return null;

  // -------------------------
  // UI
  // -------------------------
  return (
    <div style={styles.wrapper}>
      {/* פרשה */}
      <select
        style={styles.select}
        value={parasha}
        onChange={(e) => {
          setParasha(e.target.value);
          setDaf("");
        }}
      >
        <option value="">בחר פרשה</option>
        {parashiot.map((p) => (
          <option key={p}>{p}</option>
        ))}
      </select>

      {/* דף */}
      <select
        style={styles.select}
        value={daf}
        disabled={!parasha}
        onChange={(e) => setDaf(e.target.value)}
      >
        <option value="">בחר דף</option>
        {dafim.map((d) => (
          <option key={d}>{d}</option>
        ))}
      </select>
    </div>
  );
}

const styles = {
  wrapper: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    gap: 12,
    marginTop: 20,
    marginBottom: 20,
  },
  select: {
    width: 200,
    padding: "10px 12px",
    borderRadius: 10,
    border: "1px solid #ccc",
    fontSize: 16,
    cursor: "pointer",
    background: "white",
  },
};
