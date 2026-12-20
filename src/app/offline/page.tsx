import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="offline-shell">
      <section className="offline-card">
        <p className="offline-kicker">โหมดออฟไลน์ · พมจ.ปัตตานี</p>
        <h1>ยังไม่ได้เชื่อมต่ออินเทอร์เน็ต</h1>
        <p>
          คู่มือเตรียมสอบนักพัฒนาสังคมทั้ง 11 บท ข้อสอบ และแฟลชการ์ดจะถูกบันทึกไว้ในเครื่องเมื่อคุณเปิดหน้าหลักอย่างน้อย 1
          ครั้งขณะออนไลน์
        </p>
        <Link href="/" className="btn-primary">
          ลองกลับไปหน้าหลัก
        </Link>
      </section>
    </main>
  );
}
