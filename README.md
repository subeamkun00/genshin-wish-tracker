# ✨ Genshin Wish Tracker

เว็บแอปพลิเคชันสำหรับบันทึกและจัดการประวัติการสุ่มในเกม **Genshin Impact** ช่วยให้ผู้เล่นสามารถติดตามจำนวนการสุ่ม (Pity) จัดการตัวละครและอาวุธที่ได้รับ พร้อมดูสถิติการสุ่มได้ในที่เดียว

---

## 🌟 Features

- **Dashboard** — ภาพรวมข้อมูลการสุ่มและสถิติของบัญชี
- **Wish History** — ดู เพิ่ม แก้ไข และลบประวัติการสุ่ม
- **Import Wishes** — นำเข้าประวัติการสุ่มจาก Wish History URL
- **Character Collection** — จัดการและแสดงตัวละครที่ได้รับ
- **Weapon Collection** — จัดการและแสดงอาวุธที่ได้รับ
- **Statistics** — วิเคราะห์สถิติและประวัติการสุ่ม
- **Game Accounts** — จัดการบัญชี Genshin Impact หลายบัญชี
- **Banner Management** — ดูข้อมูลตู้สุ่ม
- **Pity Tracking** — ติดตามจำนวนการสุ่มและระดับความหายาก
- **Multi-user Authentication** — สมัครสมาชิกและเข้าสู่ระบบ
- **Thai / English** — รองรับภาษาไทยและภาษาอังกฤษ

---

## 🖥️ Tech Stack

| Technology   | Description               |
| ------------ | ------------------------- |
| React        | Frontend                  |
| TypeScript   | Programming Language      |
| Vite         | Development & Build Tool  |
| Tailwind CSS | UI Styling                |
| Node.js      | Backend Runtime           |
| Express.js   | Backend API               |
| Supabase     | Database & Authentication |
| PostgreSQL   | Database                  |
| Recharts     | Data Visualization        |
| React Router | Application Routing       |

---

## 📂 Project Structure

```text
genshin-wish-tracker/
│
├── public/
│   └── images/
│
├── src/
│   ├── components/
│   ├── contexts/
│   ├── layouts/
│   ├── lib/
│   ├── pages/
│   └── App.tsx
│
├── server/
│   └── src/
│       ├── routes/
│       ├── import.ts
│       └── index.ts
│
├── .env
├── .gitignore
├── package.json
└── README.md
```

---

## ⚙️ Installation

### 1. Clone Repository

```bash
git clone https://github.com/USERNAME/genshin-wish-tracker.git
```

```bash
cd genshin-wish-tracker
```

เปลี่ยน `USERNAME` เป็นชื่อบัญชี GitHub ของคุณ

### 2. Install Frontend Dependencies

```bash
npm install
```

### 3. Configure Frontend Environment

สร้างไฟล์ `.env.local` ที่โฟลเดอร์หลัก

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
VITE_API_URL=http://localhost:3001
```

### 4. Install Backend Dependencies

```bash
cd server
npm install
```

สร้างไฟล์ `server/.env`

```env
PORT=3001
FRONTEND_URL=http://localhost:5173

SUPABASE_URL=YOUR_SUPABASE_URL
SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

### 5. Start Development Servers

เปิด Terminal แรกสำหรับ Backend

```bash
cd server
npm run dev
```

เปิด Terminal ที่สองสำหรับ Frontend

```bash
npm run dev
```

เปิดเว็บไซต์ผ่าน:

```text
http://localhost:5173
```

---

## 🔐 Environment Variables

โปรเจกต์ต้องใช้ Environment Variables สำหรับเชื่อมต่อ Supabase และ Backend

**Frontend**

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_API_URL`

**Backend**

- `PORT`
- `FRONTEND_URL`
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`

> ห้ามอัปโหลดไฟล์ `.env` หรือเปิดเผย Secret Keys ลงบน GitHub

---

## 🚀 Build for Production

Frontend:

```bash
npm run build
```

Backend:

```bash
cd server
npm run build
```

---

## 🔒 Security

- ใช้ Supabase Authentication สำหรับจัดการบัญชีผู้ใช้
- ใช้ Row Level Security (RLS) เพื่อควบคุมการเข้าถึงข้อมูล
- ใช้ Environment Variables สำหรับจัดเก็บค่าการเชื่อมต่อ
- ไม่เผยแพร่ Wish History URL หรือ Auth Key ให้บุคคลอื่น

---

## 📌 Project Status

**Development / Deployment Preparation**

โปรเจกต์อยู่ระหว่างการพัฒนาและเตรียมเปิดใช้งานออนไลน์

---

## ⚠️ Disclaimer

Genshin Wish Tracker เป็นโปรเจกต์ที่พัฒนาขึ้นโดยแฟนเกมเพื่อใช้ติดตามและจัดการข้อมูลการสุ่มส่วนบุคคล ไม่มีความเกี่ยวข้องหรือได้รับการรับรองอย่างเป็นทางการจาก HoYoverse

Genshin Impact เป็นเครื่องหมายการค้าของ HoYoverse

---

\<p align="center">   Made with ❤️ for Genshin Impact Players \</p>
