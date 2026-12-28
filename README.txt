คู่มือติดตั้งด้วยโทรศัพท์ (ใช้เบราว์เซอร์ Safari หรือ Chrome ไม่ต้องใช้คอมพิวเตอร์)
ชื่อเมนูในเว็บบริการอาจเปลี่ยนได้ ถ้าหาปุ่มไม่เจอ ให้เปิดเมนู ☰ หรือเลือก "ขอเว็บไซต์สำหรับเดสก์ท็อป"

ก่อนเริ่ม: ถ้าใช้เว็บคิวเดิมอยู่ ให้กด "ดาวน์โหลดไฟล์สำรอง" ในเว็บเดิมก่อน

ส่วนที่ 1 — แตกไฟล์
1. iPhone: เปิดแอป "ไฟล์" แล้วแตะ shop-queue.zip หนึ่งครั้ง จะได้โฟลเดอร์
   Android: เปิดแอป Files by Google แตะไฟล์ ZIP แล้วเลือก "แตกไฟล์"

ส่วนที่ 2 — อัปโหลดเว็บขึ้น GitHub
2. สมัครบัญชีที่ github.com
3. กด + > New repository ตั้งชื่อ เช่น my-queue เลือก Public ติ๊ก Add a README file แล้วกด Create repository
4. กด Add file > Upload files แล้วเลือก "ทุกไฟล์" ในโฟลเดอร์ที่แตกไว้ (ไม่มีโฟลเดอร์ย่อย) กด Commit changes
5. เปิดดูรายการไฟล์ ต้องเห็น index.html, admin.html, setup.sql ฯลฯ อยู่ชั้นนอกสุด
ห้ามอัปโหลดไฟล์สำรองข้อมูล (queue-backup-...json) ขึ้น GitHub เพราะทุกคนเปิดดูได้

ส่วนที่ 3 — สร้างฐานข้อมูล Supabase
6. ไปที่ supabase.com สมัคร (กด Continue with GitHub ได้)
7. กด New project เลือกแพ็กเกจ Free ตั้งชื่อ ตั้ง Database password (จดเก็บไว้)
   เลือก Region: Southeast Asia (Singapore) แล้วรอจนสร้างเสร็จ
8. เปิดอีกแท็บ: ใน GitHub แตะไฟล์ setup.sql แล้วกดปุ่มคัดลอก (Copy raw file)
9. ใน Supabase เปิด SQL Editor วางทั้งหมด แล้วกด Run
   ถ้ามีคำเตือนเรื่อง destructive ให้กดยืนยัน ผลที่ถูกต้องคือ Success

ส่วนที่ 4 — สร้างบัญชีเจ้าของร้าน
10. เมนู Authentication > Users > Add user > Create new user
    ใส่อีเมลและรหัสผ่านที่เดายาก และติ๊ก Auto Confirm User
11. เมนู Authentication > Sign In / Providers ปิด "Allow new users to sign up" แล้วกด Save
12. กลับไป SQL Editor วางคำสั่งนี้ เปลี่ยนอีเมลให้ตรงกับข้อ 10 (ตัวพิมพ์เล็ก) แล้วกด Run

insert into public.owners (user_id)
select id from auth.users where email = 'you@example.com'
on conflict do nothing
returning user_id;

    ครั้งแรกต้องได้ผลลัพธ์ 1 แถว ถ้าได้ 0 แถว ให้ตรวจอีเมล

ส่วนที่ 5 — เชื่อมเว็บกับฐานข้อมูล
13. ใน Supabase กดปุ่ม Connect (หรือ Settings > API Keys) คัดลอก
    - Project URL   (https://xxxx.supabase.co)
    - Publishable key   (ขึ้นต้น sb_publishable_)
    ห้ามใช้ Secret key หรือ service_role เด็ดขาด
14. ใน GitHub แตะ config.js > ไอคอนดินสอ ใส่สองค่าระหว่าง ' ' แล้วกด Commit changes

ส่วนที่ 6 — เผยแพร่
15. ใน repository ไปที่ Settings > Pages
    Source: Deploy from a branch  Branch: main  โฟลเดอร์: / (root)  กด Save
16. รอประมาณ 10 นาที ลิงก์จะแสดงในหน้า Pages
    หน้าร้าน (ส่งให้ลูกค้า):  https://ชื่อผู้ใช้.github.io/my-queue/
    หลังร้าน (ของคุณ):       https://ชื่อผู้ใช้.github.io/my-queue/admin.html

ส่วนที่ 7 — เพิ่มลงหน้าจอโฮม
17. iPhone: เปิดหน้าหลังร้านใน Safari > ปุ่มแชร์ > เพิ่มไปยังหน้าจอโฮม
    Android: เปิดใน Chrome > เมนู ⋮ > เพิ่มลงในหน้าจอหลัก
    ลูกค้าทำแบบเดียวกันกับหน้าร้านได้

ย้ายข้อมูลเดิม
- หลังร้าน > ตั้งค่า > กู้คืนจากไฟล์ เลือกไฟล์สำรองจากเว็บเดิม
- ถ้าเว็บใหม่อยู่ที่อยู่เดียวกับเว็บเดิม จะมีปุ่ม "นำเข้าคิวจากแอปเวอร์ชันเดิมในเครื่องนี้"
- การกู้คืน "แทนที่" ข้อมูลทั้งหมด ไม่ใช่การรวม

ทดสอบก่อนส่งลิงก์ให้ลูกค้า
- เพิ่มคิวทดลอง แล้วเปิดหน้าร้านจากโทรศัพท์อีกเครื่อง
- ต้องไม่เห็นชื่อลูกค้า ช่องทางติดต่อ รายละเอียด หรือบันทึกภายใน

สิ่งที่ลูกค้าเห็น
ชื่อแสดงผลหรือรหัสคิว ประเภทงาน กำหนดส่ง สถานะ ความคืบหน้า และข้อมูลร้าน
อย่าใส่ข้อมูลส่วนตัวในช่อง "ชื่อแสดงผล" หรือ "ประเภทงาน"
"จำนวนคิวที่รออยู่" นับคิวรอทั้งหมด รวมคิวที่ซ่อน

ข้อจำกัดแพ็กเกจฟรี (ข้อมูล ณ ธันวาคม 2026)
- Supabase: ฐานข้อมูล 500 MB พื้นที่ไฟล์ 1 GB และจะพักโปรเจกต์ที่แทบไม่มีการใช้งาน 1 สัปดาห์
  ถ้าโหลดข้อมูลไม่ได้ ให้เข้า Supabase แล้วกด Resume project
- GitHub Pages แบบฟรีต้องใช้ repository แบบ Public (โค้ดเปิดเผย แต่ข้อมูลคิวไม่ได้อยู่ใน GitHub)
- แพ็กเกจฟรีไม่ควรถือเป็นที่สำรองข้อมูล ดาวน์โหลดไฟล์สำรองเป็นประจำ

ลืมรหัสผ่าน: เข้า Supabase > SQL Editor แล้วรันคำสั่งนี้ (เปลี่ยนรหัสและอีเมล)
update auth.users set encrypted_password = extensions.crypt('รหัสผ่านใหม่', extensions.gen_salt('bf'))
where email = 'you@example.com';
