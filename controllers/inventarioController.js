const Inventario = require('../models/Inventario');

// Obtener todo el inventario (con paginación)
exports.obtenerInventario = async (req, res) => {
  try {
    // Obtener parámetros de paginación de la query
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'nombre';
    const order = req.query.order === 'asc' ? 1 : -1;
    const search = req.query.search || '';

    // Calcular skip
    const skip = (page - 1) * limit;

    // Construir filtro de búsqueda
    let filter = {};
    if (search) {
      filter = {
        $or: [
          { nombre: { $regex: search, $options: 'i' } },
          { 'equipos.nombre': { $regex: search, $options: 'i' } }
        ]
      };
    }

    // Obtener categorías con paginación
    const categorias = await Inventario.find(filter)
      .sort({ [sortBy]: order })
      .skip(skip)
      .limit(limit);
    
    // Filtrar equipos no disponibles para usuarios normales
    const categoriasDisponibles = categorias.map(categoria => {
      return {
        ...categoria.toObject(),
        equipos: categoria.equipos.filter(equipo => 
          equipo.estado === 'Activo' && equipo.stock > 0
        )
      };
    }).filter(categoria => categoria.equipos.length > 0); 

    // Contar total de categorías
    const total = await Inventario.countDocuments(filter);

    // Calcular información de paginación
    const totalPages = Math.ceil(total / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    res.json({
      categorias: categoriasDisponibles,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: total,
        itemsPerPage: limit,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null
      }
    });
  } catch (error) {
    console.error('Error al obtener inventario:', error);
    res.status(500).json({ message: 'Error al obtener inventario' });
  }
};

// Endpoint para admin (ver todo el inventario con paginación)
exports.obtenerInventarioCompleto = async (req, res) => {
  try {
    // Obtener parámetros de paginación de la query
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'nombre';
    const order = req.query.order === 'asc' ? 1 : -1;
    const search = req.query.search || '';

    // Calcular skip
    const skip = (page - 1) * limit;

    // Construir filtro de búsqueda
    let filter = {};
    if (search) {
      filter = {
        $or: [
          { nombre: { $regex: search, $options: 'i' } },
          { 'equipos.nombre': { $regex: search, $options: 'i' } }
        ]
      };
    }

    // Obtener categorías con paginación
    const categorias = await Inventario.find(filter)
      .sort({ [sortBy]: order })
      .skip(skip)
      .limit(limit);

    // Contar total de categorías
    const total = await Inventario.countDocuments(filter);

    // Calcular información de paginación
    const totalPages = Math.ceil(total / limit);
    const hasNextPage = page < totalPages;
    const hasPrevPage = page > 1;

    res.json({
      categorias,
      pagination: {
        currentPage: page,
        totalPages,
        totalItems: total,
        itemsPerPage: limit,
        hasNextPage,
        hasPrevPage,
        nextPage: hasNextPage ? page + 1 : null,
        prevPage: hasPrevPage ? page - 1 : null
      }
    });
  } catch (error) {
    console.error('Error al obtener inventario completo:', error);
    res.status(500).json({ message: 'Error al obtener inventario' });
  }
};

// Obtener una categoría por ID
exports.obtenerCategoriaPorId = async (req, res) => {
  try {
    const categoria = await Inventario.findById(req.params.id);
    if (!categoria) {
      return res.status(404).json({ message: "Categoría no encontrada" });
    }
    res.json(categoria);
  } catch (error) {
    console.error("Error al obtener categoría:", error);
    res.status(500).json({ message: "Error al obtener categoría" });
  }
};

// Crear una nueva categoría
exports.crearCategoria = async (req, res) => {
  try {
    const nuevaCategoria = new Inventario(req.body);
    await nuevaCategoria.save();
    res.status(201).json(nuevaCategoria);
  } catch (error) {
    console.error("Error al crear categoría:", error);
    res.status(500).json({ message: "Error al crear categoría" });
  }
};

// Actualizar un equipo dentro de una categoría usando el id de la categoría y el nombre del equipo
exports.actualizarEquipo = async (req, res) => {
  const { categoriaId, nombreEquipo } = req.params;  // Recibimos el id de la categoría y el nombre del equipo
  const { nombre, precio, descripcion, stock, stockMinimo, estado } = req.body;  // Recibimos los datos a actualizar

 // console.log("ID de la categoría:", categoriaId);  // Imprimir el id de la categoría
 // console.log("Nombre del equipo:", nombreEquipo);  // Imprimir el nombre del equipo
 // console.log("Datos del formulario recibido:", req.body);  // Mostrar los datos recibidos

  try {
    // Buscar la categoría por id
    const categoria = await Inventario.findById(categoriaId);  // Ahora buscamos por id de la categoría
    if (!categoria) {
      return res.status(404).json({ message: "Categoría no encontrada" });
    }

    // Buscar el equipo dentro de esa categoría por su nombre
    const equipo = categoria.equipos.find(eq => eq.nombre === nombreEquipo);  // Buscar el equipo por nombre
    if (!equipo) {
      return res.status(404).json({ message: "Equipo no encontrado" });
    }

    // Actualizar los campos del equipo
    if (nombre !== undefined) equipo.nombre = nombre;
    if (precio !== undefined) equipo.precio = precio;
    if (descripcion !== undefined) equipo.descripcion = descripcion;
    if (stock !== undefined) equipo.stock = stock;
    if (stockMinimo !== undefined) equipo.stockMinimo = stockMinimo;
    if (estado !== undefined) equipo.estado = estado;

    // Guardar la categoría con los cambios del equipo
    await categoria.save();

    // Devolver el equipo actualizado
    res.json(equipo);
  } catch (error) {
   // console.error("Error al actualizar equipo:", error);
    res.status(500).json({ message: "Error al actualizar equipo" });
  }
};



// Restar stock de un equipo
exports.restarStock = async (req, res) => {
  const { categoriaId, equipoId } = req.params;
  const { cantidad } = req.body;

  try {
    const categoria = await Inventario.findById(categoriaId);
    if (!categoria) {
      return res.status(404).json({ message: "Categoría no encontrada" });
    }

    const equipo = categoria.equipos.find(eq => eq.id === equipoId);
    if (!equipo) {
      return res.status(404).json({ message: "Equipo no encontrado" });
    }

    if (equipo.stock < cantidad) {
      return res.status(400).json({ message: "No hay suficiente stock disponible" });
    }

    equipo.stock -= cantidad;
    await categoria.save();

    res.json({ message: "Stock actualizado", equipo });
  } catch (error) {
    console.error("Error al restar stock:", error);
    res.status(500).json({ message: "Error al restar stock" });
  }
};


exports.eliminarEquipo = async (req, res) => {
  const { categoriaId, equipoId } = req.params;

  try {
    const categoria = await Inventario.findById(categoriaId);
    if (!categoria) {
      return res.status(404).json({ message: "Categoría no encontrada" });
    }

    const equipoIndex = categoria.equipos.findIndex(eq => eq.id === equipoId);
    if (equipoIndex === -1) {
      return res.status(404).json({ message: "Equipo no encontrado" });
    }

    categoria.equipos.splice(equipoIndex, 1);
    await categoria.save();

    res.json({ message: "Equipo eliminado correctamente" });
  } catch (error) {
    console.error("Error al eliminar equipo:", error);
    res.status(500).json({ message: "Error al eliminar equipo" });
  }
};