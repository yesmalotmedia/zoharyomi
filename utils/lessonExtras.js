// "דף השיעור החדש": לימוד עם הרב (ודף מקורות, כשיש) לכל שיעור עיון.
// הנתונים נבנים מחוץ לאתר (zohar-transcribe/batch) ונשמרים בקובץ לכל שיעור:
//   data/lessons/iyun/<id>.json  =  { study: { sentences, anchors }, sheet?: {...} }
//
// פעיל (PUBLIC = true): לשונית "לימוד עם הרב (בטא)" לכולם, והדף נפתח ב"משולב" כמו קודם.
// PUBLIC = false מסתיר שוב, ואז רק ?preview=<PREVIEW_KEY> מציג.
import { readFile } from "node:fs/promises";
import path from "node:path";

export const PUBLIC = true;
export const PREVIEW_KEY = "hY7qW2mXc9Lp";

const DIR = path.join(process.cwd(), "data", "lessons");

export async function getLessonExtras(type, lessonId, preview) {
  if (!PUBLIC && preview !== PREVIEW_KEY) return null;
  if (!/^\d+$/.test(String(lessonId))) return null;
  try {
    const data = JSON.parse(await readFile(path.join(DIR, type, `${lessonId}.json`), "utf8"));
    // דף מקורות אוטומטי (autoSheet): בינתיים רק בתצוגה מוקדמת, ורק כשאין דף ידני
    if (!data.sheet && data.autoSheet && preview === PREVIEW_KEY) data.sheet = data.autoSheet;
    delete data.autoSheet;
    return data;
  } catch {
    return null; // לשיעור הזה עוד אין נתונים
  }
}
