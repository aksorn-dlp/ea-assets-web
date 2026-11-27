// ชื่อ org และชื่อคลัง (ห้ามใส่ token ในไฟล์นี้หรือไฟล์ใด ๆ)
export const OWNER = "aksorn-dlp";
export const REPO = "english-arena-assets";
export const BRANCH = "main";

// true = ใช้ข้อมูลตัวอย่างใน data/ (ไม่ต่อ GitHub) ใช้ตอนทดลองแก้หน้าตาเว็บ · ใช้งานจริง = false
export const USE_SAMPLE = false;

// ล็อกอินด้วย GitHub (GitHub App) · เว้นว่างทั้งสองค่า = ปิด ใช้หน้ากุญแจแบบเดิมอย่างเดียว
// AUTH_CLIENT_ID = Client ID ของ GitHub App (ไม่ลับ ใส่ได้) · ห้ามใส่ client secret ที่นี่เด็ดขาด (อยู่ที่ตัวกลาง auth-worker)
// AUTH_WORKER_URL = ที่อยู่ตัวกลางที่แลกบัตรผ่านกับ GitHub เช่น https://xxxx.workers.dev
export const AUTH_CLIENT_ID = "Iv23livT2LSx4B6so7pG";
export const AUTH_WORKER_URL = "https://ea-assets-auth.pichowaporn-k.workers.dev";
