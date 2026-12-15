// הדף עצמו הוא client component, לכן ה-metadata מוגדר כאן. בשלב ניסיון - לא לאינדקס.
export const metadata = {
  title: "חיפוש בשיעורים",
  robots: { index: false, follow: false },
};

export default function SearchLayout({ children }) {
  return children;
}
