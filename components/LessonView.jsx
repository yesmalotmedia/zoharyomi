"use client";

import { useState, useEffect, useRef } from "react";
import LessonNav from "@/components/LessonNav";
import ShareButton from "@/components/ShareButton";
import SourceSheet from "@/components/SourceSheet";
import SourceList from "./SourceList";
import StudyView from "@/components/StudyView";
import EnglishView, { Captions } from "@/components/EnglishView";

/* מימדי החלון הצף בדסקטופ (40% גדול יותר מהגודל המקורי 300x168) */
const FLOAT_WIDTH_DESKTOP = 420; // 300 * 1.4
const FLOAT_HEIGHT_DESKTOP = 235; // 168 * 1.4
const FLOAT_MARGIN = 20;
const MOBILE_BREAKPOINT = 480; // טלפון בלבד - חלונות קטנים בדסקטופ לא נכללים
const MOBILE_FLOAT_SIDE_MARGIN = 10;

/* גודל הטקסט - נשמר בדפדפן ומשותף לכל השיעורים */
const TEXT_SIZE_DEFAULT = 17;
const TEXT_SIZE_MIN = 13;
const TEXT_SIZE_MAX = 29;
const TEXT_SIZE_STEP = 2;

/* המשך צפייה - לא שומרים את תחילת הסרטון או את סופו */
const RESUME_MIN_SECONDS = 20;
const RESUME_END_MARGIN = 30;
const formatTime = (sec) => {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
};

/* חישוב גודל החלון הצף לפי רוחב viewport:
   - דסקטופ/חלון רחב (≥768): 420×235 בפינה
   - חלון ביניים (480–767): גודל קטן בפינה, לא רוחב מלא
   - מובייל (<480): רוחב מלא עם שוליים, מוצמד לתחתית */
function computeFloatSize(viewportWidth) {
  if (viewportWidth >= 768) {
    return {
      width: FLOAT_WIDTH_DESKTOP,
      height: FLOAT_HEIGHT_DESKTOP,
      anchor: "corner",
    };
  }
  if (viewportWidth >= MOBILE_BREAKPOINT) {
    return { width: 280, height: 158, anchor: "corner" };
  }
  const width = Math.max(200, viewportWidth - MOBILE_FLOAT_SIDE_MARGIN * 2);
  const height = Math.round((width * 9) / 16);
  return { width, height, anchor: "bottom" };
}

// sheetInStudyOnly - בדף השיעור הרגיל דף המקורות מוצג רק בתוך "לימוד עם הרב", כדי שהתצוגות הקיימות לא ישתנו
// הקטע בתחילת הטקסט שלא נקרא בשיעור הזה - כמו בלימוד עם הרב (study.skip: נלמד בשיעור הקודם / הרב דילג).
// מחזיר כמה תווים לעמעם בארמית ובעברית. בעברית - רק פסקאות שלמות (הפסקאות מקבילות לפסקאות בארמית, אחת לשורה).
function previousLessonPart(item, study) {
  if (!study?.sentences?.length || !(study.skip > 0 || study.skipWord > 0)) return null;
  const start = study.skip || 0;
  if (start >= study.sentences.length) return null;
  // הרב התחיל באמצע המשפט: מחפשים את המילה שבה התחיל (skipWord)
  const from = String(study.sentences[start]).trim().split(/\s+/).slice(study.skipWord || 0).join(" ");
  const aramit = String(item.aramit ?? "");
  // מיקום המשפט הראשון שנקרא בטקסט עצמו - לפי אותיות בלבד (בלי ניקוד ופיסוק)
  const map = [];
  let letters = "";
  for (let i = 0; i < aramit.length; i++) if (/[א-ת]/.test(aramit[i])) { letters += aramit[i]; map.push(i); }
  const key = from.replace(/[^א-ת]/g, "").slice(0, 30);
  // מחפשים אחרי תחילת המשפט עצמו (אותן מילים יכולות להופיע גם קודם בטקסט)
  const head = String(study.sentences[start]).replace(/[^א-ת]/g, "").slice(0, 30);
  const from0 = head.length >= 10 ? Math.max(0, letters.indexOf(head)) : 0;
  const at = key.length >= 10 ? letters.indexOf(key, from0) : -1;
  if (at <= 0) return null;
  let ar = map[at];
  // עד תחילת המילה
  while (ar > 0 && !/\s/.test(aramit[ar - 1])) ar--;
  const paras = (aramit.slice(0, ar).match(/\n/g) || []).length;
  const hebrew = String(item.hebrew ?? "");
  let he = 0;
  for (let n = 0; n < paras; n++) { const j = hebrew.indexOf("\n", he); if (j < 0) { he = 0; break; } he = j + 1; }
  return { ar, he, reason: study.skipReason };
}

export default function LessonView({ item, type, sheet, study, english, startMode, sheetInStudyOnly }) {
  const [isMobile, setIsMobile] = useState(false);
  // דף עם "לימוד עם הרב" נפתח ישר בתצוגה הזו
  const [viewMode, setViewMode] = useState(startMode ?? (study ? "study" : "both"));
  const [isFloating, setIsFloating] = useState(false);

  // מיקום החלון הצף - נשמר בין הצפות (ברירת מחדל: פינה ימנית תחתונה)
  const [floatPos, setFloatPos] = useState(null);

  // גודל החלון הצף - מחושב לפי רוחב המסך כדי שיתאים גם למובייל
  // (מתחיל בגודל דסקטופ קבוע כדי שהרינדור הראשון יהיה זהה בשרת ובלקוח;
  //  מתעדכן בפועל ב-useEffect הראשון, לפני שהחלון הצף אי פעם מוצג)
  const [floatSize, setFloatSize] = useState({
    width: FLOAT_WIDTH_DESKTOP,
    height: FLOAT_HEIGHT_DESKTOP,
    anchor: "corner",
  });

  const videoRef = useRef(null);
  const dragInfoRef = useRef(null); // { startX, startY, originLeft, originTop, moved }
  const justDraggedRef = useRef(false); // true ממש אחרי גרירה, כדי לבטל את ה-click הבא
  const [isDragging, setIsDragging] = useState(false);

  // האם הסרטון "הופעל" - לפני זה מציגים תמונת תצוגה משלנו וכפתור play משלנו,
  // ורק בלחיצה עליו טוענים בפועל את ה-iframe (עם autoplay). כך המשתמש אף פעם
  // לא לוחץ על כפתור ה-play המקורי של יוטיוב (זה שגורם בפועל לניווט/לפתיחת
  // האפליקציה במובייל) - הוא לוחץ רק על האלמנט שלנו.
  const [playing, setPlaying] = useState(false);

  const [textSize, setTextSize] = useState(TEXT_SIZE_DEFAULT);
  // מהיכן להתחיל את הסרטון (המקום שבו המשתמש עצר בפעם הקודמת)
  const [resumeAt, setResumeAt] = useState(0);
  const iframeRef = useRef(null);
  // הזמן הנוכחי בסרטון (מהנגן) - לסנכרון "לימוד עם הרב"
  const [now, setNow] = useState(0);
  const [playerStarted, setPlayerStarted] = useState(false);

  /* ------------------------ בדיקת מובייל + גודל החלון הצף ------------------------ */
  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      setIsMobile(w < MOBILE_BREAKPOINT);
      setFloatSize(computeFloatSize(w));
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  /* כשגודל החלון הצף משתנה (למשל סיבוב מסך) - נדאג שהמיקום הקודם עדיין בתוך המסך */
  useEffect(() => {
    setFloatPos((prev) => (prev ? clampPos(prev.left, prev.top) : prev));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floatSize]);

  /* ------------------------ מיקום ברירת מחדל לחלון הצף ------------------------ */
  useEffect(() => {
    if (typeof window === "undefined") return;
    setFloatPos(
      (prev) =>
        prev ?? {
          left: window.innerWidth - floatSize.width - FLOAT_MARGIN,
          top: window.innerHeight - floatSize.height - FLOAT_MARGIN,
        },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ------------------------ וידאו צף ------------------------ */
  useEffect(() => {
    if (viewMode === "study") {
      setIsFloating(false);
      return;
    }
    const onScroll = () => {
      const scroll = window.scrollY;
      const pageScrollable =
        document.documentElement.scrollHeight - window.innerHeight;

      // הפיכה למצב צף - רק אם הדף ארוך מספיק לגלול ממנו חזרה לאפס
      if (!isFloating && scroll > 350 && pageScrollable >= 400)
        setIsFloating(true);
      // חזרה למצב קבוע - תמיד אפשרית, גם בדפים קצרים
      if (isFloating && scroll <= 0) setIsFloating(false);
    };
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, [isFloating, viewMode]);

  /* ------------------------ גרירת החלון הצף ------------------------ */
  const clampPos = (left, top) => {
    if (typeof window === "undefined") return { left, top };
    const maxLeft = window.innerWidth - floatSize.width - 4;
    const maxTop = window.innerHeight - floatSize.height - 4;
    return {
      left: Math.min(Math.max(left, 4), Math.max(maxLeft, 4)),
      top: Math.min(Math.max(top, 4), Math.max(maxTop, 4)),
    };
  };

  const handleDragStart = (clientX, clientY) => {
    if (!floatPos) return;
    dragInfoRef.current = {
      startX: clientX,
      startY: clientY,
      originLeft: floatPos.left,
      originTop: floatPos.top,
      moved: false,
    };
    setIsDragging(true);
  };

  const handleDragMove = (clientX, clientY) => {
    const info = dragInfoRef.current;
    if (!info) return;
    const dx = clientX - info.startX;
    const dy = clientY - info.startY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) info.moved = true;
    setFloatPos(clampPos(info.originLeft + dx, info.originTop + dy));
  };

  const handleDragEnd = () => {
    setIsDragging(false);
    const info = dragInfoRef.current;
    dragInfoRef.current = null;
    if (info?.moved) {
      // הייתה גרירה אמיתית - נסמן כדי שה-click שיגיע אחרי mouseup יתבטל
      justDraggedRef.current = true;
    }
  };

  const onMouseDownVideo = (e) => {
    if (!isFloating || floatSize.anchor === "bottom") return;
    e.preventDefault();
    handleDragStart(e.clientX, e.clientY);
  };

  const onTouchStartVideo = (e) => {
    if (!isFloating || floatSize.anchor === "bottom") return;
    const t = e.touches[0];
    handleDragStart(t.clientX, t.clientY);
  };

  useEffect(() => {
    if (!isDragging) return;

    const onMouseMove = (e) => handleDragMove(e.clientX, e.clientY);
    const onMouseUp = () => handleDragEnd();
    const onTouchMove = (e) => {
      const t = e.touches[0];
      if (!t) return;
      // מונע גלילה של הדף בזמן גרירת הווידאו
      e.preventDefault();
      handleDragMove(t.clientX, t.clientY);
    };
    const onTouchEnd = () => handleDragEnd();

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    window.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDragging]);

  /* קליק על אזור הגרירה (הפס העליון) - אם לא הייתה גרירה ממשית, לא עושים כלום מיוחד */
  const handleHandleClick = () => {
    justDraggedRef.current = false;
  };

  /* ------------------------ YouTube embed ------------------------ */
  function extractYoutubeId(url) {
    try {
      if (url.includes("youtu.be")) {
        return url.split("youtu.be/")[1].split("?")[0];
      }
      return new URL(url).searchParams.get("v") || "";
    } catch {
      return "";
    }
  }

  function buildEmbedUrl(id, start) {
    if (!id) return "";
    const params = new URLSearchParams({
      rel: "0",
      playsinline: "1", // לא לפתוח נגן מסך-מלא של המכשיר ב-iOS
      autoplay: "1", // טוענים את ה-iframe רק לאחר לחיצה על כפתור ה-play שלנו, אז מתחילים ישר בנגינה
      enablejsapi: "1", // כדי לקבל מהנגן את הזמן הנוכחי (המשך צפייה)
    });
    if (typeof window !== "undefined") params.set("origin", window.location.origin);
    if (start) params.set("start", String(Math.floor(start)));
    return `https://www.youtube.com/embed/${id}?${params.toString()}`;
  }

  const videoNode = item?.youtube?.nodes?.find((n) => n.type === "VIDEO");
  const videoUrl = videoNode?.videoData?.video?.src?.url ?? "";
  const videoId = extractYoutubeId(videoUrl);
  const thumbnailUrl = videoId
    ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
    : "";
  const positionKey = `videoPos:${videoId}`;
  const embedUrl = buildEmbedUrl(videoId, resumeAt);

  /* ------------------------ גודל טקסט ------------------------ */
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("textSize"));
      if (saved >= TEXT_SIZE_MIN && saved <= TEXT_SIZE_MAX) setTextSize(saved);
    } catch {}
  }, []);

  const changeTextSize = (delta) => {
    setTextSize((prev) => {
      const size = Math.min(TEXT_SIZE_MAX, Math.max(TEXT_SIZE_MIN, prev + delta));
      try {
        localStorage.setItem("textSize", String(size));
      } catch {}
      return size;
    });
  };

  /* ------------------------ המשך צפייה מאותה נקודה ------------------------ */
  useEffect(() => {
    if (!videoId) return;
    try {
      // קישור לדקה מסוימת (למשל מתוצאת חיפוש): ?t=<שניות> גובר על המקום השמור
      const t = Number(new URLSearchParams(window.location.search).get("t"));
      if (t > 0) return setResumeAt(Math.floor(t));
      const saved = Number(localStorage.getItem(positionKey));
      setResumeAt(saved >= RESUME_MIN_SECONDS ? saved : 0);
    } catch {}
  }, [videoId, positionKey]);

  // נגן היוטיוב שולח את הזמן הנוכחי ב-postMessage (אחרי שנרשמים אליו ב-"listening")
  useEffect(() => {
    if (!playing || !videoId) return;
    let lastSaved = 0;
    let duration = 0;

    const onMessage = (e) => {
      if (!/^https:\/\/(www\.)?youtube(-nocookie)?\.com$/.test(e.origin)) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      let data;
      try {
        data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      const info = data?.event === "infoDelivery" ? data.info : null;
      if (!info) return;
      if (info.playerState === 1) setPlayerStarted(true);
      if (typeof info.duration === "number") duration = info.duration;
      if (typeof info.currentTime === "number")
        setNow((prev) => (Math.abs(prev - info.currentTime) >= 0.3 ? info.currentTime : prev));

      try {
        // סוף הסרטון - אין מה להמשיך בפעם הבאה
        if (info.playerState === 0) {
          localStorage.removeItem(positionKey);
          return;
        }
        const t = info.currentTime;
        if (typeof t !== "number" || Math.abs(t - lastSaved) < 5) return;
        lastSaved = t;

        if (t < RESUME_MIN_SECONDS || (duration && t > duration - RESUME_END_MARGIN))
          localStorage.removeItem(positionKey);
        else localStorage.setItem(positionKey, String(Math.floor(t)));
      } catch {}
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [playing, videoId, positionKey]);

  const listenToPlayer = () => {
    setPlayerStarted(false); // נגן חדש נטען
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
      "*",
    );
  };

  /* באנגלית הכתוביות שלנו על הסרטון - מכבים את כתוביות יוטיוב כדי שלא יסתירו זו את זו.
     יוטיוב טוען את הכתוביות שלו רק אחרי תחילת הנגינה, ולכן ממתינים לה ומבקשים שוב אחרי רגע */
  const hideYoutubeCaptions = viewMode === "en" && english && playerStarted;
  useEffect(() => {
    if (!hideYoutubeCaptions) return;
    const hide = () =>
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func: "unloadModule", args: ["captions"] }),
        "*",
      );
    hide();
    const timers = [1000, 3000].map((ms) => setTimeout(hide, ms));
    return () => timers.forEach(clearTimeout);
  }, [hideYoutubeCaptions]);

  /* קפיצה לרגע מסוים בסרטון (מדף המקורות) */
  const seekTo = (sec) => {
    setNow(sec);
    const player = iframeRef.current?.contentWindow;
    if (playing && player) {
      player.postMessage(JSON.stringify({ event: "command", func: "seekTo", args: [sec, true] }), "*");
      player.postMessage(JSON.stringify({ event: "command", func: "playVideo", args: [] }), "*");
    } else {
      setResumeAt(sec);
      setPlaying(true);
    }
  };

  /* מעבר אל/מ"לימוד עם הרב" מזיז את הסרטון במסך (נטען מחדש) - ממשיכים מאותה נקודה */
  const switchMode = (mode) => {
    if (playing && (mode === "study") !== (viewMode === "study")) setResumeAt(Math.floor(now));
    setViewMode(mode);
  };

  const startFromBeginning = () => {
    try {
      localStorage.removeItem(positionKey);
    } catch {}
    setResumeAt(0);
    setPlaying(true);
  };

  /* ------------------------ רנדור ------------------------ */
  const isStudy = viewMode === "study" && study;
  const prevPart = previousLessonPart(item, study);
  const dimText = (text, n) =>
    n > 0 ? (
      <>
        <span style={styles.before}>{String(text).slice(0, n)}</span>
        {String(text).slice(n)}
      </>
    ) : (
      text
    );
  const isEnglish = viewMode === "en" && english;
  const videoBlock = videoUrl && (
      <div
        ref={videoRef}
        style={
          isFloating
            ? floatSize.anchor === "bottom"
              ? {
                  ...styles.floatingVideoWrapper,
                  width: floatSize.width,
                  height: floatSize.height,
                  left: "50%",
                  transform: "translateX(-50%)",
                  bottom: 12,
                  top: "auto",
                  right: "auto",
                }
              : {
                  ...styles.floatingVideoWrapper,
                  width: floatSize.width,
                  height: floatSize.height,
                  left: floatPos?.left ?? "auto",
                  top: floatPos?.top ?? "auto",
                  right: floatPos ? "auto" : 20,
                  bottom: floatPos ? "auto" : 20,
                  cursor: isDragging ? "grabbing" : "grab",
                }
            : styles.videoWrapper
        }
      >
        {/* פס גרירה קטן בראש החלון - רק כשמעוגן לפינה (דסקטופ/חלון ביניים); במובייל (anchor=bottom) החלון מוצמד לתחתית בלי גרירה */}
        {isFloating && floatSize.anchor !== "bottom" && (
          <div
            style={{
              ...styles.dragHandle,
              cursor: isDragging ? "grabbing" : "grab",
            }}
            onMouseDown={onMouseDownVideo}
            onTouchStart={onTouchStartVideo}
            onClick={(e) => {
              e.stopPropagation();
              handleHandleClick();
            }}
          >
            <span style={styles.dragHandleGrip}>⠿</span>
          </div>
        )}
        {playing ? (
          <iframe
            ref={iframeRef}
            onLoad={listenToPlayer}
            style={styles.video}
            src={embedUrl}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            // sandbox חוסם באופן מוחלט (ע"י הדפדפן) גם ניווט של כל העמוד וגם
            // פתיחת חלון/טאב חדש מתוך ה-iframe (זה מה שקרה במסך ה"השהיה" -
            // הקישורים ל"סרטונים מומלצים"/"צפה ביוטיוב" ניסו לפתוח טאב חדש).
            // play/pause/seek רגילים לא צריכים את ההרשאות האלה כלל.
            sandbox="allow-scripts allow-same-origin allow-presentation"
          />
        ) : (
          /* תמונת תצוגה וכפתור play משלנו, במקום הנגן המקורי של יוטיוב -
             כך שהמשתמש לעולם לא לוחץ בפועל על כפתור ה-play המקורי, וזה
             מבטל את הניווט/פתיחת האפליקציה שקרתה בלחיצה עליו במובייל */
          <button
            type="button"
            onClick={() => setPlaying(true)}
            style={styles.posterButton}
            aria-label="הפעל את הסרטון"
          >
            {thumbnailUrl && (
              <img src={thumbnailUrl} alt="" style={styles.posterImage} />
            )}
            <span style={styles.playIconCircle}>
              <span style={styles.playIconTriangle} />
            </span>
            {resumeAt > 0 && (
              <span style={styles.resumeBadge}>
                ממשיכים מ-{formatTime(resumeAt)}
              </span>
            )}
          </button>
        )}
        {isEnglish && playing && <Captions cues={english.cues} now={now} />}
      </div>

  );

  return (
    <div style={{ ...styles.container, ...(isStudy ? styles.containerWide : null) }}>
      {/* פרטי השיעור */}
      <div style={styles.detailsRow}>
        <div style={styles.details}>
          פרשת {item.parasha} • {item.section && <>{item.section} • </>}דף {item.daf} עמוד {item.page}
          {item.par && <> • פסקה {item.par}</>}
        </div>
        <ShareButton />
      </div>

      {/* ניווט */}
      <LessonNav type={type} pageid={item.pageid} />

      {/* וידאו */}
      {!isStudy && videoBlock}

      {videoUrl && !playing && resumeAt > 0 && !isStudy && (
        <button type="button" onClick={startFromBeginning} style={styles.restartBtn}>
          ↺ להתחיל את הסרטון מההתחלה
        </button>
      )}

      {/* כפתורי מצבים */}
      <div style={styles.modeButtons}>
        {[...(study ? ["study"] : []), "he", "ar", "both", "sources", ...(english ? ["en"] : [])]
          .filter((mode) => mode !== "sources" || type == "iyun")
          .map((mode) => (
            <button
              key={mode}
              onClick={() => switchMode(mode)}
              style={{
                ...styles.modeBtn,
                background: viewMode === mode ? "#0a3a75" : "#eee",
                color: viewMode === mode ? "white" : "black",
              }}
            >
              {mode === "study" && (
                <>
                  לימוד עם הרב <span style={styles.beta}>בטא</span>
                </>
              )}
              {mode === "he" && "עברית"}
              {mode === "ar" && "ארמית"}
              {mode === "both" && "משולב"}
              {mode === "sources" && "דפי מקורות"}
              {mode === "en" && "English"}
            </button>
          ))}
      </div>

      {/* גודל טקסט */}
      {viewMode !== "sources" && (
        <div style={styles.textSizeRow}>
          <span>גודל טקסט:</span>
          <button
            type="button"
            onClick={() => changeTextSize(-TEXT_SIZE_STEP)}
            disabled={textSize <= TEXT_SIZE_MIN}
            style={styles.textSizeBtn}
            aria-label="הקטנת הטקסט"
          >
            א−
          </button>
          <button
            type="button"
            onClick={() => changeTextSize(TEXT_SIZE_STEP)}
            disabled={textSize >= TEXT_SIZE_MAX}
            style={{ ...styles.textSizeBtn, fontSize: 19 }}
            aria-label="הגדלת הטקסט"
          >
            א+
          </button>
        </div>
      )}

      {/* לימוד עם הרב - הזוהר עם סמן, והמקורות לצידו */}
      {isStudy && (
        <StudyView
          passage={study}
          sheet={sheet}
          now={now}
          playing={playing}
          onSeek={seekTo}
          video={videoBlock}
          textSize={textSize}
          lessonId={type === "iyun" ? Number(item?.pageid) || null : null}
        />
      )}

      {/* השיעור באנגלית */}
      {isEnglish && (
        <EnglishView data={english} now={now} playing={playing} onSeek={seekTo} textSize={textSize} />
      )}

      {/* אזור תוכן */}
      {viewMode !== "sources" && !isStudy && !isEnglish && (
        <div
          style={{
            ...styles.columnsWrapper,
            flexDirection:
              viewMode === "both" ? (isMobile ? "column" : "row") : "column",
          }}
        >
          {(viewMode === "he" || viewMode === "both") && (
            <div style={styles.column}>
              <h3 style={styles.sectionTitle}>עברית</h3>
              <p style={{ ...styles.text, fontSize: textSize }}>{dimText(item.hebrew, prevPart?.he)}</p>
            </div>
          )}

          {(viewMode === "ar" || viewMode === "both") && (
            <div style={styles.column}>
              <h3 style={styles.sectionTitle}>ארמית</h3>
              <p style={{ ...styles.text, fontSize: textSize }}>{dimText(item.aramit, prevPart?.ar)}</p>
            </div>
          )}
        </div>
      )}

      {/* דפי מקורות – במקום הטקסט */}
      {viewMode === "sources" && (
        <div style={styles.sourcesWrapper}>
          {/* רשימת המקורות (קורא / מזכיר), ומתחתיה צילום דף המקורות כשיש */}
          <SourceList list={sheet} onSeek={seekTo} />
          {item.sources ? (
            <>
              {sheet?.length > 0 && <h2 style={{ fontSize: 19, color: "#0a3a75", margin: "0 0 12px" }}>צילום דף המקורות</h2>}
              <iframe
                src={item.sources}
                title="דף מקורות"
                style={{
                  width: "100%",
                  height: "90vh",
                  border: "none",
                  borderRadius: 12,
                  boxShadow: "0 2px 12px rgba(0,0,0,0.12)",
                }}
                loading="lazy"
              />
            </>
          ) : (
            !sheet?.length && <p style={{ textAlign: "center", color: "#6b7280", padding: "40px 0" }}>לשיעור הזה עדיין אין דף מקורות.</p>
          )}
        </div>
      )}

      {sheet && !sheetInStudyOnly && !isStudy && !isEnglish && <SourceSheet sheet={sheet} onSeek={seekTo} />}
    </div>
  );
}

/* ===================== STYLES ===================== */
const styles = {
  beta: {
    fontSize: "0.7em",
    fontWeight: 700,
    padding: "1px 6px",
    marginInlineStart: 4,
    borderRadius: 99,
    background: "#f4b400",
    color: "#1b2433",
    verticalAlign: "middle",
  },
  container: {
    direction: "rtl",
    padding: 20,
    maxWidth: 900,
    margin: "0 auto",
    fontFamily: "sans-serif",
    marginBottom: 200,
  },

  containerWide: {
    maxWidth: 1240,
  },

  detailsRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 30,
    flexWrap: "wrap",
  },

  details: {
    fontSize: 20,
    fontWeight: 600,
    color: "#0a3a75",
  },

  videoWrapper: {
    position: "relative",
    width: "100%",
    paddingBottom: "56.25%",
    marginBottom: 20,
    borderRadius: 12,
    overflow: "hidden",
    background: "#000",
  },

  floatingVideoWrapper: {
    position: "fixed",
    zIndex: 9999,
    borderRadius: 12,
    overflow: "hidden",
    background: "#000",
    boxShadow: "0 4px 15px rgba(0,0,0,0.25)",
    userSelect: "none",
  },

  dragHandle: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 26,
    zIndex: 2,
    background: "linear-gradient(rgba(0,0,0,0.55), rgba(0,0,0,0))",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  dragHandleGrip: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 14,
    lineHeight: 1,
    letterSpacing: 2,
    pointerEvents: "none",
  },

  video: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    border: "none",
  },

  posterButton: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    padding: 0,
    margin: 0,
    border: "none",
    background: "#000",
    cursor: "pointer",
  },

  posterImage: {
    position: "absolute",
    inset: 0,
    width: "100%",
    height: "100%",
    objectFit: "cover",
  },

  playIconCircle: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    width: 56,
    height: 56,
    borderRadius: "50%",
    background: "rgba(0,0,0,0.65)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },

  playIconTriangle: {
    width: 0,
    height: 0,
    borderTop: "12px solid transparent",
    borderBottom: "12px solid transparent",
    borderLeft: "18px solid white",
    marginRight: -4,
  },

  modeButtons: {
    display: "flex",
    gap: 6,
    marginBottom: 18,
    flexWrap: "wrap",
  },

  modeBtn: {
    flex: "1 1 auto",
    padding: "8px 10px",
    fontSize: 15,
    whiteSpace: "nowrap",
    borderRadius: 10,
    border: "none",
    cursor: "pointer",
  },

  columnsWrapper: {
    display: "flex",
    gap: 20,
  },

  column: {
    flex: 1,
    background: "#f8f8f8",
    padding: 20,
    borderRadius: 12,
  },

  before: { opacity: 0.4 },
  prevHint: { fontSize: 13, color: "#8a919e", margin: "0 0 6px" },

  sectionTitle: {
    fontSize: 20,
    marginBottom: 10,
    color: "#0a3a75",
  },

  text: {
    whiteSpace: "pre-wrap",
    lineHeight: 1.9,
    fontSize: 17,
  },

  resumeBadge: {
    position: "absolute",
    bottom: 12,
    right: 12,
    background: "rgba(0,0,0,0.7)",
    color: "white",
    fontSize: 14,
    padding: "4px 10px",
    borderRadius: 6,
  },

  restartBtn: {
    display: "block",
    margin: "-10px 0 20px",
    background: "none",
    border: "none",
    color: "#1b73c0",
    fontSize: 14,
    cursor: "pointer",
    padding: 0,
  },

  textSizeRow: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 20,
    color: "#555",
    fontSize: 15,
  },

  textSizeBtn: {
    minWidth: 44,
    height: 36,
    borderRadius: 8,
    border: "1px solid #d0d8e8",
    background: "#f0f4fa",
    color: "#0a3a75",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
  },

  /* דפי מקורות */
  sourcesWrapper: {
    maxWidth: 800,
    margin: "0 auto",
  },

  sourcePage: {
    width: "100%",
    marginBottom: 32,
    background: "white",
    boxShadow: "0 2px 12px rgba(0,0,0,0.12)",
  },
};
