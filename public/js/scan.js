// Barcode-Erkennung läuft komplett auf dem Gerät (ZXing als WebAssembly).
let bereit;
function laden() {
  return (bereit ??= new Promise((ok, nein) => {
    const s = document.createElement("script");
    s.src = "/vendor/zxing-reader.js";
    s.onload = async () => {
      try {
        await ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => (p.endsWith(".wasm") ? "/vendor/zxing_reader.wasm" : pre + p) }, fireImmediately: true });
        ok(ZXingWASM);
      } catch (e) { bereit = null; nein(e); }
    };
    s.onerror = () => { bereit = null; nein(new Error("Scanner konnte nicht geladen werden")); };
    document.head.append(s);
  }));
}
const OPT = { formats: ["EAN13", "EAN8", "UPCA", "UPCE"], tryHarder: true, maxNumberOfSymbols: 1 };

export function pruefziffer(c) {
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const z = [...c].map(Number), p = z.pop();
  const s = z.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0);
  return (10 - (s % 10)) % 10 === p;
}
export const normal = (c) => (c.length === 12 ? "0" + c : c);

export async function ausBild(datei) {
  const z = await laden();
  const [r] = await z.readBarcodes(datei, OPT);
  return r?.text ? normal(r.text) : null;
}

export async function kameraStarten(video, gefunden, dauernd = false) {
  const [z, strom] = await Promise.all([
    laden(),
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } }),
  ]);
  const spur = strom.getVideoTracks()[0];
  let laeuft = true;
  const stoppen = () => { laeuft = false; strom.getTracks().forEach((t) => t.stop()); video.srcObject = null; };
  video.srcObject = strom;
  await video.play();
  const kann = spur.getCapabilities?.() ?? {};
  // Neuere iPhones stellen aus der Nähe nicht scharf. Mit 2x Zoom kann man mehr Abstand halten.
  if (kann.zoom?.max >= 2) spur.applyConstraints({ advanced: [{ zoom: 2 }] }).catch(() => {});

  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  let letzter = "", gezaehlt = "", gesehen = 0;
  (async () => {
    while (laeuft) {
      const w = video.videoWidth, h = video.videoHeight;
      if (w && !document.hidden) {
        // Mittleren Ausschnitt lesen, das ist schneller und trifft den Rahmen
        const aw = Math.round(w * 0.9), ah = Math.round(h * 0.6), f = Math.min(1, 1100 / aw);
        cv.width = Math.round(aw * f); cv.height = Math.round(ah * f);
        cx.drawImage(video, (w - aw) / 2, (h - ah) / 2, aw, ah, 0, 0, cv.width, cv.height);
        try {
          const [r] = await z.readBarcodes(cx.getImageData(0, 0, cv.width, cv.height), OPT);
          if (r?.text && laeuft) {
            // Erst wenn zweimal hintereinander derselbe Code erkannt wird, gilt er
            if (r.text === letzter) {
              if (!dauernd) { stoppen(); gefunden(normal(r.text)); return; }
              // Fortlaufend: Dieselbe Packung zählt erst wieder, wenn sie kurz aus dem Bild war
              if (r.text !== gezaehlt) { gezaehlt = r.text; gefunden(normal(r.text)); }
              gesehen = Date.now();
            }
            letzter = r.text;
          } else if (gezaehlt && Date.now() - gesehen > 900) { gezaehlt = ""; letzter = ""; }
        } catch { /* nächstes Bild */ }
      }
      await new Promise((ok) => setTimeout(ok, 90));
    }
  })();
  let an = false;
  return {
    stoppen,
    licht: kann.torch ? async () => { an = !an; await spur.applyConstraints({ advanced: [{ torch: an }] }).catch(() => {}); return an; } : null,
  };
}
