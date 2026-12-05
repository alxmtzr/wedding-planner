import { monthsBefore } from "@/domain/dates";

export type Locale = "de" | "en";

export interface SeedAgeGroup {
  name: Record<Locale, string>;
  plannedCount: number;
}

/** Default three age groups per Q11/Q17 (more can be added per project). */
export const DEFAULT_AGE_GROUPS: readonly SeedAgeGroup[] = [
  { name: { de: "Baby", en: "Baby" }, plannedCount: 0 },
  { name: { de: "Kind", en: "Child" }, plannedCount: 6 },
  { name: { de: "Erwachsener", en: "Adult" }, plannedCount: 70 },
];

export interface SeedCategory {
  icon: string;
  name: Record<Locale, string>;
}

export const DEFAULT_CATEGORIES: readonly SeedCategory[] = [
  { icon: "building-2", name: { de: "Location", en: "Venue" } },
  { icon: "utensils", name: { de: "Catering & Essen", en: "Catering & Food" } },
  { icon: "wine", name: { de: "Getränke", en: "Drinks" } },
  { icon: "cake", name: { de: "Hochzeitstorte", en: "Wedding Cake" } },
  { icon: "music", name: { de: "Musik & DJ", en: "Music & DJ" } },
  { icon: "camera", name: { de: "Fotografie", en: "Photography" } },
  { icon: "video", name: { de: "Videografie", en: "Videography" } },
  { icon: "flower-2", name: { de: "Floristik & Deko", en: "Flowers & Decor" } },
  { icon: "sparkles", name: { de: "Brautoutfit", en: "Bridal Attire" } },
  { icon: "shirt", name: { de: "Outfit Bräutigam", en: "Groom Attire" } },
  { icon: "scissors", name: { de: "Haare & Make-up", en: "Hair & Make-up" } },
  { icon: "gem", name: { de: "Trauringe", en: "Wedding Rings" } },
  { icon: "mail", name: { de: "Papeterie & Einladungen", en: "Stationery & Invites" } },
  { icon: "landmark", name: { de: "Standesamt & Trauung", en: "Ceremony & Officiant" } },
  { icon: "car", name: { de: "Transport", en: "Transport" } },
  { icon: "bed", name: { de: "Übernachtung", en: "Accommodation" } },
  { icon: "gift", name: { de: "Gastgeschenke", en: "Guest Favors" } },
  { icon: "plane", name: { de: "Flitterwochen", en: "Honeymoon" } },
  { icon: "more-horizontal", name: { de: "Sonstiges", en: "Miscellaneous" } },
];

export interface SeedTask {
  offsetDays: number;
  title: Record<Locale, string>;
}

/** Standard wedding checklist (~40 tasks) anchored to the wedding date. */
export const TASK_TEMPLATE: readonly SeedTask[] = [
  { offsetDays: monthsBefore(12), title: { de: "Gesamtbudget und Rahmen festlegen", en: "Define overall budget and vision" } },
  { offsetDays: monthsBefore(12), title: { de: "Erste Gästeliste (Grobplanung) erstellen", en: "Draft initial guest list" } },
  { offsetDays: monthsBefore(12), title: { de: "Wunschtermine eingrenzen", en: "Narrow down preferred wedding dates" } },
  { offsetDays: monthsBefore(11), title: { de: "Locations anfragen und besichtigen", en: "Request quotes and tour venues" } },
  { offsetDays: monthsBefore(11), title: { de: "Location vergleichen und verbindlich buchen", en: "Compare and book wedding venue" } },
  { offsetDays: monthsBefore(10), title: { de: "Catering klären und Angebote einholen", en: "Gather catering quotes" } },
  { offsetDays: monthsBefore(10), title: { de: "Fotograf/in auswählen und buchen", en: "Choose and book photographer" } },
  { offsetDays: monthsBefore(10), title: { de: "Videograf/in prüfen und ggf. buchen", en: "Consider and book videographer" } },
  { offsetDays: monthsBefore(9), title: { de: "DJ oder Band anfragen und buchen", en: "Book DJ or live band" } },
  { offsetDays: monthsBefore(9), title: { de: "Freie/n Trauredner/in oder Kirche anfragen", en: "Book officiant or church" } },
  { offsetDays: monthsBefore(9), title: { de: "Save-the-Date-Karten gestalten und versenden", en: "Send Save-the-Date cards" } },
  { offsetDays: monthsBefore(8), title: { de: "Brautoutfit aussuchen und bestellen", en: "Choose and order bridal attire" } },
  { offsetDays: monthsBefore(8), title: { de: "Hotelkontingente für Gäste reservieren", en: "Reserve hotel room blocks for guests" } },
  { offsetDays: monthsBefore(7), title: { de: "Floristik- und Dekokonzept abstimmen", en: "Plan flowers and decoration concept" } },
  { offsetDays: monthsBefore(7), title: { de: "Trauzeugen offiziell fragen", en: "Ask witnesses / wedding party" } },
  { offsetDays: monthsBefore(6), title: { de: "Standesamt-Termin anmelden (frühestens 6 Monate vorher)", en: "Register civil ceremony date" } },
  { offsetDays: monthsBefore(6), title: { de: "Outfit für Bräutigam / Partner aussuchen", en: "Choose groom / partner attire" } },
  { offsetDays: monthsBefore(6), title: { de: "Einladungskarten gestalten und drucken", en: "Design and print wedding invitations" } },
  { offsetDays: monthsBefore(5), title: { de: "Einladungen versenden (mit Rückmeldefrist)", en: "Send out wedding invitations" } },
  { offsetDays: monthsBefore(5), title: { de: "Probeessen beim Catering / in der Location", en: "Attend menu tasting" } },
  { offsetDays: monthsBefore(5), title: { de: "Hochzeitstorte verkosten und bestellen", en: "Taste and order wedding cake" } },
  { offsetDays: monthsBefore(4), title: { de: "Trauringe aussuchen und Gravur festlegen", en: "Choose wedding rings and engraving" } },
  { offsetDays: monthsBefore(4), title: { de: "Haare & Make-up buchen und Probetermin vereinbaren", en: "Book hair & make-up and schedule trial" } },
  { offsetDays: monthsBefore(4), title: { de: "Flitterwochen planen und Urlaub einreichen", en: "Plan honeymoon and request time off" } },
  { offsetDays: monthsBefore(3), title: { de: "Ablauf der Trauung und Musikauswahl besprechen", en: "Finalize ceremony script and music" } },
  { offsetDays: monthsBefore(3), title: { de: "Transport / Hochzeitsauto organisieren", en: "Arrange wedding day transport" } },
  { offsetDays: monthsBefore(3), title: { de: "Gastgeschenke auswählen", en: "Select guest favors" } },
  { offsetDays: monthsBefore(2), title: { de: "Rückmeldungen (RSVP) und Essenswünsche nachfassen", en: "Follow up on pending RSVPs and meals" } },
  { offsetDays: monthsBefore(2), title: { de: "Änderungstermin / Anprobe Outfits", en: "Attend attire fitting and alterations" } },
  { offsetDays: monthsBefore(2), title: { de: "Musikwunschliste mit DJ / Band abstimmen", en: "Share music must-plays and do-not-plays" } },
  { offsetDays: monthsBefore(1), title: { de: "Finale Gästezahl und Allergien an Location/Catering melden", en: "Confirm final headcount and allergies" } },
  { offsetDays: monthsBefore(1), title: { de: "Menükarten, Tischkarten und Programmhefte drucken", en: "Print menus, place cards and programs" } },
  { offsetDays: monthsBefore(1), title: { de: "Trauringe abholen", en: "Pick up wedding rings" } },
  { offsetDays: monthsBefore(1), title: { de: "Schuhe einlaufen", en: "Break in wedding shoes" } },
  { offsetDays: -14, title: { de: "Tagesablauf mit allen Dienstleistern abgleichen", en: "Confirm timeline with all vendors" } },
  { offsetDays: -14, title: { de: "Offene Anzahlungen und Zahlungsziele prüfen", en: "Check upcoming vendor payments" } },
  { offsetDays: -7, title: { de: "Notfalltasche und Dokumente für Standesamt bereitlegen", en: "Pack emergency kit and legal documents" } },
  { offsetDays: -2, title: { de: "Deko und Gastgeschenke zur Location bringen", en: "Deliver decor and favors to venue" } },
  { offsetDays: 14, title: { de: "Restrechnungen begleichen und Kautionen prüfen", en: "Settle final invoices and deposits" } },
  { offsetDays: 30, title: { de: "Dankeskarten mit Fotos versenden", en: "Send thank-you cards" } },
];
