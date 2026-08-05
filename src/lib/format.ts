const TIME_ZONE = "Europe/Paris";
const LOCALE = "fr-FR";

const dateFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "long",
  year: "numeric",
  timeZone: TIME_ZONE,
});

const timeFormatter = new Intl.DateTimeFormat(LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
});

/** « 02 août 2026 » */
export function formatDateFr(value: Date): string {
  return dateFormatter.format(value);
}

/** « 02 août 2026, 22:14 » */
export function formatDateTimeFr(value: Date): string {
  return `${dateFormatter.format(value)}, ${timeFormatter.format(value)}`;
}

/** « 02 août 2026 · 22:14 » — variante utilisée par les indicateurs. */
export function formatDateTimeDotFr(value: Date): string {
  return `${dateFormatter.format(value)} · ${timeFormatter.format(value)}`;
}

/**
 * Les dates de démonstration sont exprimées en heure locale de Paris. Toutes
 * tombent en juillet/août, période durant laquelle la France est à UTC+2
 * (CEST) ; la conversion utilise donc un décalage constant.
 */
const CEST_OFFSET_HOURS = 2;

export function parisSummerInstant(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): Date {
  return new Date(
    Date.UTC(year, month - 1, day, hour - CEST_OFFSET_HOURS, minute),
  );
}
