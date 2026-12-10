/** Formatos de fecha en español, en la zona horaria del navegador (el backend guarda en UTC). */
const dateTime = new Intl.DateTimeFormat("es-GT", { dateStyle: "medium", timeStyle: "short" });
const relative = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

/** "hace 3 horas", "hace 2 días"… */
export function timeAgo(iso: string) {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;
  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return "hace un momento";
}
