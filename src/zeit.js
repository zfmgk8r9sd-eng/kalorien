// Nächster Zeitpunkt (UTC-Millisekunden), an dem es in der Zeitzone "zone" gerade "HH:MM" ist.
// Berücksichtigt Sommer- und Winterzeit.
const teile = (ms, zone) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  }).formatToParts(ms).map((x) => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
};

export function naechsterTermin(jetzt, zeit, zone) {
  const [h, m] = zeit.split(":").map(Number);
  const lokal = new Date(teile(jetzt, zone));
  for (let tag = 0; tag < 3; tag++) {
    const ziel = Date.UTC(lokal.getUTCFullYear(), lokal.getUTCMonth(), lokal.getUTCDate() + tag, h, m);
    let ms = ziel;
    for (let i = 0; i < 3; i++) ms += ziel - teile(ms, zone); // an den Zonen-Versatz annähern
    if (ms > jetzt + 1000) return ms;
  }
  return jetzt + 86400000;
}
