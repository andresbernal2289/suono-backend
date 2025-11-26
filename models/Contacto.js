const mongoose = require('mongoose');

const contactoSchema = new mongoose.Schema({
  nombre: { type: String, required: true },
  email: { type: String, required: true },
  telefono: { type: String },
  empresa: { type: String },
  tipoPQRS: { type: String },
  mensaje: { type: String, required: true },
  // Respuesta del administrador
  respuesta: { type: String, default: '' },
  respondido: { type: Boolean, default: false },
  fechaRespuesta: { type: Date },
  fecha: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Contacto', contactoSchema);
