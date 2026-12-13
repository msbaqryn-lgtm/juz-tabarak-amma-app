// تعديلات على مشروع Android المُولَّد (بعد: npx cap add android)
import fs from "node:fs";
import path from "node:path";

// 1) AndroidManifest.xml: الصلاحيات + خدمة التعرف على الكلام (Android 11+) + الاتجاه العمودي
const mf = "android/app/src/main/AndroidManifest.xml";
let x = fs.readFileSync(mf, "utf8");

if (!x.includes("android.speech.RecognitionService")) {
  x = x.replace(
    "</manifest>",
    `    <queries>\n        <intent>\n            <action android:name="android.speech.RecognitionService" />\n        </intent>\n    </queries>\n</manifest>`
  );
}
for (const p of [
  "android.permission.RECORD_AUDIO",
  "android.permission.INTERNET",
  "android.permission.MODIFY_AUDIO_SETTINGS"
]) {
  if (!x.includes(p)) {
    x = x.replace("</manifest>", `    <uses-permission android:name="${p}" />\n</manifest>`);
  }
}
if (!x.includes("screenOrientation")) {
  x = x.replace("<activity", '<activity android:screenOrientation="portrait"');
}
fs.writeFileSync(mf, x);

// 2) gradle.properties: زيادة ذاكرة Gradle لتعبئة ملفات الصوت الكبيرة داخل APK دون نفاد الذاكرة
const gp = "android/gradle.properties";
if (fs.existsSync(gp)) {
  let g = fs.readFileSync(gp, "utf8");
  const jvm = "org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m";
  g = /^org\.gradle\.jvmargs=.*$/m.test(g) ? g.replace(/^org\.gradle\.jvmargs=.*$/m, jvm) : g + `\n${jvm}\n`;
  fs.writeFileSync(gp, g);
}

// 3) app/build.gradle: عدم إعادة ضغط ملفات MP3 لتسريع البناء والتشغيل
const bg = "android/app/build.gradle";
if (fs.existsSync(bg)) {
  let b = fs.readFileSync(bg, "utf8");
  if (!b.includes("noCompress")) {
    b = b.replace(
      /android\s*\{/,
      `android {\n    androidResources {\n        noCompress += "mp3"\n    }`
    );
    fs.writeFileSync(bg, b);
  }
}

// 4) استبدال أيقونة Capacitor الافتراضية بأيقونة التطبيق
const resDir = "android/app/src/main/res";
const icon512 = "app/icon-512.png";
const icon192 = "app/icon-192.png";
if (fs.existsSync(resDir) && fs.existsSync(icon512)) {
  const anydpi = path.join(resDir, "mipmap-anydpi-v26");
  if (fs.existsSync(anydpi)) fs.rmSync(anydpi, { recursive: true, force: true });
  for (const dir of fs.readdirSync(resDir)) {
    if (!dir.startsWith("mipmap-")) continue;
    const full = path.join(resDir, dir);
    if (!fs.statSync(full).isDirectory()) continue;
    const src = dir.includes("xxxhdpi") || dir.includes("xxhdpi") ? icon512 : (fs.existsSync(icon192) ? icon192 : icon512);
    for (const name of ["ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"]) {
      const target = path.join(full, name);
      if (fs.existsSync(target)) fs.copyFileSync(src, target);
    }
  }
}

console.log("Android project patched successfully.");
