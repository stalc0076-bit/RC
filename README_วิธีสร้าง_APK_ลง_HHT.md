# คู่มือสร้างไฟล์ `.apk` แอป **Railcard Request PRO** เพื่อติดตั้งบนเครื่อง HHT (Android)

โปรเจกต์นี้ห่อเว็บแอป **Railcard Request PRO** เป็นแอป Android แท้ พร้อมรองรับ:
- **หัวอ่านเลเซอร์ HHT** ทั้งแบบ Keyboard Wedge และแบบ Intent (Zebra DataWedge / Honeywell / Urovo / Newland)
- **กล้องถ่าย Barcode** บนมือถือและ HHT
- **บันทึก Ticket ถาวร** (IndexedDB + LocalStorage + ซิงค์ Realtime กับ `Code.gs`)
- **สั่งพิมพ์ Railcard** ผ่านระบบ Print ของ Android และ Export CSV ลงเครื่องโดยตรง

---

## วิธีที่ 1: สร้างไฟล์ `.apk` อัตโนมัติผ่าน GitHub (ง่ายที่สุด ไม่ต้องลง Android Studio)
1. สมัคร/เข้าสู่ระบบ [GitHub](https://github.com) แล้วสร้าง Repository ใหม่ (ตั้งเป็น Private หรือ Public ก็ได้)
2. อัปโหลดไฟล์และโฟลเดอร์ทั้งหมดใน zip นี้ขึ้นไปยัง Repository (ต้องมีโฟลเดอร์ `.github/workflows/build-apk.yml`)
3. ไปที่แท็บ **Actions** บน GitHub รอประมาณ 2 นาทีให้รันเสร็จ (ขึ้นเครื่องหมายถูกสีเขียว)
4. คลิกเข้าไปที่ Workflow ที่รันเสร็จ แล้วดาวน์โหลดไฟล์ **`RailcardRequestPRO-APK`** ด้านล่าง (จะได้ไฟล์ `RailcardRequestPRO.apk`)
5. นำไฟล์ `RailcardRequestPRO.apk` ส่งเข้าเครื่อง HHT (ผ่านสาย USB, Google Drive หรือส่งให้ฝ่าย IT ลงผ่าน MDM) แล้วกดติดตั้งได้เลย

---

## วิธีที่ 2: สร้างไฟล์ `.apk` ด้วย Android Studio บนคอมพิวเตอร์
1. ติดตั้งและเปิดโปรแกรม **Android Studio**
2. เลือก **Open** แล้วเลือกโฟลเดอร์ที่แตกไฟล์ zip นี้ออกมา
3. รอ Gradle ซิงค์จนเสร็จ (ครั้งแรกจะใช้เวลาโหลดไลบรารีประมาณ 1–2 นาที)
4. ไปที่เมนูด้านบน **Build > Build Bundle(s) / APK(s) > Build APK(s)**
5. เมื่อเสร็จแล้ว กด **locate** จะได้ไฟล์ `app-debug.apk` นำไปติดตั้งในเครื่อง HHT ได้ทันที

---

## การตั้งค่า Zebra DataWedge (ถ้าใช้เครื่อง HHT ยี่ห้อ Zebra)
- **แบบที่ 1 (ง่ายสุด - ไม่ต้องตั้งค่าเพิ่ม):** ใช้โปรไฟล์มาตรฐานที่เปิด `Keystroke output` + `Send ENTER key` แอปจะรับค่ายิงเข้าช่องสแกนอัตโนมัติ
- **แบบที่ 2 (Intent Mode - ยิงได้แม้ไม่ได้แตะช่องพิมพ์):** ในแอป DataWedge บนเครื่อง Zebra ให้สร้าง Profile ผูกกับแอป `com.store76.railcardpro` แล้วเปิด **Intent output** ตั้ง Action เป็น `com.store76.railcardpro.SCAN` และเลือก **Broadcast intent**

---

## การเชื่อมต่อบันทึก Realtime ลง Google Sheet
1. เปิด Google Sheet ของคุณ > **Extensions > Apps Script** วางไฟล์ `Code.gs` ที่แนบมาแล้วกด **Deploy > Web app** (Who has access: Anyone)
2. เปิดแอป **Railcard PRO** บน HHT กดปุ่ม **ตั้งค่า** มุมขวาบน แล้วนำ URL Web App (`https://script.google.com/macros/s/.../exec`) ไปวางในข้อ 3 แล้วกดบันทึก
