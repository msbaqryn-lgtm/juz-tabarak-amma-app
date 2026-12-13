// folder = اسم المجلد في everyayah.com (تم التحقق منها من قائمة الموقع الرسمية)
const RECITERS = [
  {folder:"kids-minshawi", kids:true, url:s=>`https://cdn.mp3quran.net/audio/muhammad-minshawi/r3/${String(s).padStart(3,"0")}.mp3`, name:"👦 المنشاوي مع ترديد الأطفال (المصحف المعلّم)"},
  {folder:"Yasser_Ad-Dussary_128kbps", name:"ياسر الدوسري — إمام الحرم المكي"},
  {folder:"MaherAlMuaiqly128kbps", lite:"Maher_AlMuaiqly_64kbps", name:"ماهر المعيقلي — إمام الحرم المكي"},
  {folder:"Abdurrahmaan_As-Sudais_192kbps", lite:"Abdurrahmaan_As-Sudais_64kbps", name:"عبد الرحمن السديس — إمام الحرم المكي"},
  {folder:"Saood_ash-Shuraym_128kbps", lite:"Saood_ash-Shuraym_64kbps", name:"سعود الشريم — إمام الحرم المكي"},
  {folder:"Abdullaah_3awwaad_Al-Juhaynee_128kbps", name:"عبد الله عواد الجهني — إمام الحرم المكي"},
  {folder:"Muhsin_Al_Qasim_192kbps", name:"محسن القاسم — إمام المسجد النبوي"},
  {folder:"Salah_Al_Budair_128kbps", name:"صلاح البدير — إمام المسجد النبوي"},
  {folder:"Abdullah_Matroud_128kbps", name:"عبد الله المطرود — المسجد النبوي"},
  {folder:"Hudhaify_128kbps", lite:"Hudhaify_64kbps", name:"علي الحذيفي — إمام المسجد النبوي"},
  {folder:"Muhammad_Ayyoub_128kbps", lite:"Muhammad_Ayyoub_64kbps", name:"محمد أيوب — إمام المسجد النبوي"},
  {folder:"Ali_Jaber_64kbps", name:"علي جابر — إمام المسجد النبوي"},
  {folder:"Husary_Muallim_128kbps", name:"الحصري (المصحف المعلّم) — للتعليم"},
  {folder:"Minshawy_Murattal_128kbps", name:"المنشاوي (مرتّل)"},
  {folder:"Alafasy_128kbps", lite:"Alafasy_64kbps", name:"مشاري العفاسي"}
];
