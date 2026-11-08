// หน้าต่ออายุกุญแจ (#/renew) = หน้าเชื่อมต่อในโหมด renew
// เว็บเปิดหน้านี้เองเมื่อ GitHub ตอบ 401 (กุญแจหมดอายุ) หรือเมื่อกด "ต่ออายุเลย" ในแถบเตือน

import { connectPage } from "./connect.js";

export const renewPage = () => connectPage("renew");
