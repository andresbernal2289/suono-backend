# Suono Logistic - Backend

Backend for **Suono Logistic**, an event logistics management system designed to handle clients, collaborators, services, equipment, sales, and event workflows.  
This API is built with **Node.js**, **Express**, and **MongoDB (Mongoose)**.

---

## 🚧 Project Status
This backend is **under active development**. New modules, validations, and features are being added progressively.

---

## 🚀 Features

- User authentication (JWT)
- Role-based access (Admin / User)
- CRUD for:
  - Clients
  - Collaborators
  - Equipment
  - Services
  - Events
  - Sales
- File uploads with **Multer**
- Email notifications via **Nodemailer**
- PDF generation (PDFKit)
- Live updates using **Socket.io**
- Data export to Excel (xlsx)
- Environment variables with **dotenv**

---

## 🛠️ Tech Stack

**Backend:** Node.js, Express  
**Database:** MongoDB + Mongoose  
**Authentication:** JWT  
**Real-Time:** Socket.io  
**Utilities:** Multer, Nodemailer, PDFKit, XLSX  

---

## 📁 Folder Structure

/project
│── config/ # DB connection & config files
│── controllers/ # API logic
│── middleware/ # Auth & validation middleware
│── models/ # Mongoose schemas
│── uploads/ # Uploaded files
│── routes/ # API routes
│── server.js # App entry point
│── .env # Environment variables
│── package.json
│── README.md


---

## ⚙️ Installation & Setup

### 1️⃣ Clone the repository
https://github.com/andresbernal2289/suono-logistic-backend.git

cd suono-logistic-backend


### 2️⃣ Install dependencies
npm install


### 3️⃣ Create your `.env` file
MONGO_URI=mongodb+srv://Suonobases:12345@cluster0.xczq57n.mongodb.net/suono_logistica?retryWrites=true&w=majority&appName=Cluster0
PORT=4000
FRONTEND_URL=http://localhost:3000
SECRET_KEY=tu_clave_secreta_para_JWT


### 4️⃣ Run the server in development mode

npm run dev


### 5️⃣ Run in production mode


---

## 📡 API Endpoints (Summary)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/login | User login |
| GET | /api/clientes | Get all clients |
| POST | /api/clientes | Create client |
| GET | /api/colaboradores | List collaborators |
| POST | /api/equipos | Add equipment |
| GET | /api/eventos | Get events |
| ... | ... | More endpoints coming soon |

*A full API specification will be added in `/docs/api.md`.*

---

## 📝 Future Improvements

- Add Swagger documentation  
- Implement unit tests  
- Add pagination and filtering  
- Deploy backend using Docker & Render/Railway  
- Add event history module  

---

## 👤 Author  
**Harold Riaño**  
Backend Developer  
LinkedIn: https://linkedin.com/HaroldAndresRiañoRiaño
GitHub: https://github.com/andresbernal2289  

---

## 📄 License  
MIT License — Feel free to use and modify.
