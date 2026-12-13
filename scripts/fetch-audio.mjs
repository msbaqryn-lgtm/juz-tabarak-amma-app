// تنزيل الصوتيات وتضمينها داخل التطبيق (app/audio) + توليد app/audio-manifest.js
// الاستخدام:
//   node scripts/fetch-audio.mjs --reciters core --lite true
//   node scripts/fetch-audio.mjs --reciters haramain --lite true
//   node scripts/fetch-audio.mjs --reciters all --lite true
//   node scripts/fetch-audio.mjs --reciters "kids-minshawi,Yasser_Ad-Dussary_128kbps"
//   node scripts/fetch-audio.mjs --reciters none
// --lite true : يستخدم نسخة 64kbps إن وُجدت (حجم أقل بكثير)، وتُحفظ تحت نفس اسم المجلد.
import fs from "node:fs";
import path from "node:path";

const args = Object.fromEntries(
  process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith("--") ? [...a, [v.slice(2), arr[i + 1]]] : a), [])
);
const OUT = args.out || "app/audio";
const LITE = String(args.lite ?? "true") === "true";
const MAX_MB = Number(args["max-mb"] || 1800);
const CONC = Number(args.concurrency || 10);

const PRESETS = {
  core: [
    "kids-minshawi",
    "Yasser_Ad-Dussary_128kbps",
    "MaherAlMuaiqly128kbps",
    "Abdurrahmaan_As-Sudais_192kbps"
  ],
  haramain: [
    "kids-minshawi",
    "Yasser_Ad-Dussary_128kbps",
    "MaherAlMuaiqly128kbps",
    "Abdurrahmaan_As-Sudais_192kbps",
    "Saood_ash-Shuraym_128kbps",
    "Hudhaify_128kbps",
    "Muhammad_Ayyoub_128kbps",
    "Ali_Jaber_64kbps"
  ]
};

const load = (file, name) => new Function(fs.readFileSync(file, "utf8") + `;return ${name};`)();
const QURAN = load("app/data.js", "QURAN");
const RECITERS = load("app/reciters.js", "RECITERS");

const wanted = (args.reciters || "core").trim();
if (wanted === "none") {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.writeFileSync("app/audio-manifest.js", "window.BUNDLED={};\n");
  console.log("بدون صوتيات مضمّنة (التلاوات عبر الإنترنت فقط).");
  process.exit(0);
}

let list;
if (wanted === "all") {
  list = RECITERS;
} else {
  const names = PRESETS[wanted] || wanted.split(",").map(s => s.trim()).filter(Boolean);
  list = RECITERS.filter(r => names.includes(r.folder));
}
if (!list.length) {
  console.error("لا يوجد قراء مطابقون:", wanted);
  console.error("القيم المتاحة: core | haramain | all | none | أو أسماء المجلدات مفصولة بفاصلة:");
  console.error(RECITERS.map(r => r.folder).join(", "));
  process.exit(1);
}

// إزالة أي مجلدات قراء غير مطلوبة من app/audio
const keepSet = new Set(list.map(r => r.folder));
if (fs.existsSync(OUT)) {
  for (const entry of fs.readdirSync(OUT)) {
    if (!keepSet.has(entry)) fs.rmSync(path.join(OUT, entry), { recursive: true, force: true });
  }
}

const pad = (n, l = 3) => String(n).padStart(l, "0");
const jobs = [];
for (const r of list) {
  if (r.kids) {
    for (const s of QURAN) {
      jobs.push({ r: r.folder, url: r.url(s.id), file: path.join(OUT, r.folder, `${pad(s.id)}.mp3`) });
    }
  } else {
    const src = LITE && r.lite ? r.lite : r.folder;
    for (const s of QURAN) {
      for (const a of s.ayat) {
        jobs.push({
          r: r.folder,
          url: `https://everyayah.com/data/${src}/${pad(s.id)}${pad(a.n)}.mp3`,
          file: path.join(OUT, r.folder, `${pad(s.id)}${pad(a.n)}.mp3`)
        });
      }
    }
  }
}
console.log(`القراء (${list.length}): ${list.map(r => r.folder).join(", ")} — عدد الملفات: ${jobs.length} (lite=${LITE})`);

let done = 0;
let bytes = 0;
const failed = [];

async function get(job) {
  if (fs.existsSync(job.file) && fs.statSync(job.file).size > 1000) {
    bytes += fs.statSync(job.file).size;
    return;
  }
  fs.mkdirSync(path.dirname(job.file), { recursive: true });
  for (let t = 1; t <= 5; t++) {
    try {
      const res = await fetch(job.url, {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(30000)
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1000) throw new Error("ملف صغير جداً");
      fs.writeFileSync(job.file, buf);
      bytes += buf.length;
      return;
    } catch (e) {
      if (t === 5) {
        failed.push(`${job.url} — ${e.message}`);
        return;
      }
      await new Promise(r => setTimeout(r, 800 * t));
    }
  }
}

let idx = 0;
await Promise.all(
  Array.from({ length: CONC }, async () => {
    while (idx < jobs.length) {
      const j = jobs[idx++];
      await get(j);
      if (++done % 100 === 0 || done === jobs.length) {
        console.log(`${done}/${jobs.length} — ${(bytes / 1048576).toFixed(1)} MB`);
      }
    }
  })
);

const mb = bytes / 1048576;
console.log(`الإجمالي: ${mb.toFixed(1)} MB`);
if (failed.length) {
  console.error("فشل تنزيل:\n" + failed.slice(0, 20).join("\n"));
  process.exit(1);
}
if (mb > MAX_MB) {
  console.error(`الحجم ${mb.toFixed(0)}MB يتجاوز الحد ${MAX_MB}MB. قلّل عدد القراء أو فعّل --lite.`);
  process.exit(1);
}

const manifest = Object.fromEntries(list.map(r => [r.folder, true]));
fs.writeFileSync("app/audio-manifest.js", `window.BUNDLED=${JSON.stringify(manifest)};\n`);
console.log("تم. القراء المضمَّنون:", Object.keys(manifest).join(", "));
