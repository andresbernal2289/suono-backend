# Suono Logistic API Documentation

Basic documentation of the main REST endpoints for the Suono Logistic backend.

---

## 🔐 Auth Routes

### **POST /api/auth/login**
Authenticate user and return JWT.

Body:
```json
{
  "email": "user@example.com",
  "password": "123456"
}

{
  "token": "jwt_token",
  "user": {}
}
