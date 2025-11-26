const express = require('express');
const {
  obtenerInventario,
  obtenerInventarioCompleto,
  obtenerCategoriaPorId,
  crearCategoria,
  actualizarEquipo,
  eliminarEquipo,
  restarStock
} = require('../controllers/inventarioController');

const router = express.Router();

// Rutas Inventario
router.get('/admin', obtenerInventarioCompleto); // Ruta para admin - DEBE IR ANTES de /:id
router.get('/', obtenerInventario);
router.get('/:id', obtenerCategoriaPorId);
router.post('/', crearCategoria);
router.put('/:categoriaId/equipos/:nombreEquipo', actualizarEquipo);  
router.delete('/:nombreCategoria/equipos/:nombreEquipo', eliminarEquipo); 

// Restar stock cuando se reserva
router.post('/:categoriaId/equipos/:equipoId/restar', restarStock);

module.exports = router;
