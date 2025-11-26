const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName:  { type: String, required: true },
  email:     { type: String, required: true, unique: true },
  phone:     { type: String },
  password:  { type: String, required: true },
  rol:       { type: String, enum: ['cliente', 'admin'], default: 'cliente' },
  estado:    { type: Boolean, default: true }, // true = activo, false = bloqueado
  resetToken: { type: String, default: null },
  failedAttempts: { type: Number, default: 0 }
}, {
  timestamps: true
});

module.exports = mongoose.model('Usuario', userSchema);
