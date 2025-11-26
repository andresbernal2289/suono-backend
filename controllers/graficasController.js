const Reserva = require('../models/Reserva.js');
const Inventario = require('../models/Inventario.js');
const Usuario = require('../models/Usuario.js');
const Evento = require('../models/Evento.js');

/**
 * Obtener datos completos para el dashboard de gráficas
 */
exports.getDashboardData = async (req, res) => {
  try {
    const { timeRange = 'mes' } = req.query;

    // Calcular fechas según el rango de tiempo
    const now = new Date();
    let startDate = new Date();
    
    switch(timeRange) {
      case 'semana':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'mes':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'trimestre':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'año':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        startDate.setMonth(now.getMonth() - 1);
    }

    // 1. Reservas por Estado
    const reservasPorEstado = await Reserva.aggregate([
      {
        $group: {
          _id: '$estado',
          cantidad: { $sum: 1 }
        }
      }
    ]);

    const estadosMap = {
      'pendiente': { estado: 'Pendiente', color: '#FCD34D', icon: 'Clock' },
      'confirmada': { estado: 'Confirmada', color: '#34D399', icon: 'CheckCircle' },
      'en_proceso': { estado: 'En Proceso', color: '#60A5FA', icon: 'TrendingUp' },
      'completada': { estado: 'Completada', color: '#A78BFA', icon: 'CheckCircle' },
      'cancelada': { estado: 'Cancelada', color: '#F87171', icon: 'XCircle' },
      'rechazada': { estado: 'Rechazada', color: '#9CA3AF', icon: 'XCircle' }
    };

    const reservasPorEstadoFormatted = reservasPorEstado.map(r => ({
      ...estadosMap[r._id] || { estado: r._id, color: '#9CA3AF', icon: 'Circle' },
      cantidad: r.cantidad
    }));

    // 2. Ingresos Mensuales (últimos 6 meses)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(now.getMonth() - 6);

    const ingresosMensuales = await Reserva.aggregate([
      {
        $match: {
          creadoEn: { $gte: sixMonthsAgo },
          estado: { $in: ['confirmada', 'completada'] }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$creadoEn' },
            month: { $month: '$creadoEn' }
          },
          ingresos: { $sum: '$total' },
          reservas: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    const mesesNombres = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const maxIngresos = Math.max(...ingresosMensuales.map(m => m.ingresos), 1);

    const ingresosMensualesFormatted = ingresosMensuales.map(m => ({
      mes: mesesNombres[m._id.month - 1],
      ingresos: m.ingresos,
      reservas: m.reservas,
      altura: Math.round((m.ingresos / maxIngresos) * 100)
    }));

    // 3. Tipos de Eventos Más Populares
    const tiposEventos = await Reserva.aggregate([
      {
        $match: {
          creadoEn: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$tipoEvento',
          cantidad: { $sum: 1 }
        }
      },
      {
        $sort: { cantidad: -1 }
      },
      {
        $limit: 5
      }
    ]);

    const totalEventos = tiposEventos.reduce((sum, e) => sum + e.cantidad, 0);
    const coloresEventos = ['#A78BFA', '#60A5FA', '#34D399', '#FCD34D', '#F87171'];

    const tiposEventosFormatted = tiposEventos.map((e, index) => ({
      tipo: e._id || 'Sin categoría',
      cantidad: e.cantidad,
      porcentaje: Math.round((e.cantidad / totalEventos) * 100),
      color: coloresEventos[index] || '#9CA3AF'
    }));

    // 4. Estado del Inventario por Categoría
    const inventario = await Inventario.find({});

    const estadoInventario = inventario.map(categoria => {
      const totalEquipos = categoria.equipos.length;
      const disponibles = categoria.equipos.filter(e => e.estado === 'Activo').length;
      const mantenimiento = categoria.equipos.filter(e => e.estado === 'En mantenimiento').length;
      const noDisponibles = categoria.equipos.filter(e => 
        e.estado === 'No disponible' || e.estado === 'Inactivo'
      ).length;

      return {
        categoria: categoria.nombre,
        disponible: totalEquipos > 0 ? Math.round((disponibles / totalEquipos) * 100) : 0,
        mantenimiento: totalEquipos > 0 ? Math.round((mantenimiento / totalEquipos) * 100) : 0,
        noDisponible: totalEquipos > 0 ? Math.round((noDisponibles / totalEquipos) * 100) : 0
      };
    });

    // 5. Equipos con Stock Bajo
    const equiposStockBajo = [];
    
    inventario.forEach(categoria => {
      categoria.equipos.forEach(equipo => {
        if (equipo.stock <= equipo.stockMinimo && equipo.estado !== 'Inactivo') {
          const porcentaje = (equipo.stock / equipo.stockMinimo) * 100;
          let urgencia = 'baja';
          
          if (porcentaje <= 30) {
            urgencia = 'alta';
          } else if (porcentaje <= 60) {
            urgencia = 'media';
          }

          equiposStockBajo.push({
            nombre: equipo.nombre,
            stock: equipo.stock,
            stockMinimo: equipo.stockMinimo,
            urgencia,
            categoria: categoria.nombre
          });
        }
      });
    });

    // Ordenar por urgencia y limitar a 5
    const urgenciaOrder = { alta: 0, media: 1, baja: 2 };
    equiposStockBajo.sort((a, b) => {
      if (urgenciaOrder[a.urgencia] !== urgenciaOrder[b.urgencia]) {
        return urgenciaOrder[a.urgencia] - urgenciaOrder[b.urgencia];
      }
      return (a.stock / a.stockMinimo) - (b.stock / b.stockMinimo);
    });

    const equiposStockBajoFormatted = equiposStockBajo.slice(0, 5);

    // 6. Nuevos Usuarios Registrados (últimos 6 meses)
    const usuariosNuevos = await Usuario.aggregate([
      {
        $match: {
          createdAt: { $gte: sixMonthsAgo }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            rol: '$rol'
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.year': 1, '_id.month': 1 }
      }
    ]);

    // Organizar usuarios por mes
    const usuariosPorMes = {};
    usuariosNuevos.forEach(u => {
      const key = `${u._id.year}-${u._id.month}`;
      if (!usuariosPorMes[key]) {
        usuariosPorMes[key] = {
          year: u._id.year,
          month: u._id.month,
          clientes: 0,
          admins: 0
        };
      }
      if (u._id.rol === 'cliente') {
        usuariosPorMes[key].clientes = u.count;
      } else if (u._id.rol === 'admin') {
        usuariosPorMes[key].admins = u.count;
      }
    });

    const usuariosNuevosFormatted = Object.values(usuariosPorMes)
      .sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        return a.month - b.month;
      })
      .map(u => ({
        mes: mesesNombres[u.month - 1],
        clientes: u.clientes,
        admins: u.admins
      }));

    // 7. KPIs - Totales y Comparaciones
    const totalReservas = await Reserva.countDocuments();
    const reservasPeriodoActual = await Reserva.countDocuments({
      creadoEn: { $gte: startDate }
    });

    // Calcular período anterior para comparación
    const diffTime = now - startDate;
    const startDateAnterior = new Date(startDate.getTime() - diffTime);
    const reservasPeriodoAnterior = await Reserva.countDocuments({
      creadoEn: { $gte: startDateAnterior, $lt: startDate }
    });

    const cambioReservas = reservasPeriodoAnterior > 0 
      ? Math.round(((reservasPeriodoActual - reservasPeriodoAnterior) / reservasPeriodoAnterior) * 100)
      : 0;

    // Ingresos totales
    const ingresosResult = await Reserva.aggregate([
      {
        $match: {
          estado: { $in: ['confirmada', 'completada'] }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$total' }
        }
      }
    ]);

    const ingresosTotales = ingresosResult.length > 0 ? ingresosResult[0].total : 0;

    const ingresosPeriodoActual = await Reserva.aggregate([
      {
        $match: {
          estado: { $in: ['confirmada', 'completada'] },
          creadoEn: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$total' }
        }
      }
    ]);

    const ingresosActuales = ingresosPeriodoActual.length > 0 ? ingresosPeriodoActual[0].total : 0;

    const ingresosPeriodoAnterior = await Reserva.aggregate([
      {
        $match: {
          estado: { $in: ['confirmada', 'completada'] },
          creadoEn: { $gte: startDateAnterior, $lt: startDate }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$total' }
        }
      }
    ]);

    const ingresosAnteriores = ingresosPeriodoAnterior.length > 0 ? ingresosPeriodoAnterior[0].total : 0;

    const cambioIngresos = ingresosAnteriores > 0
      ? Math.round(((ingresosActuales - ingresosAnteriores) / ingresosAnteriores) * 100)
      : 0;

    // Equipos totales y en mantenimiento
    let equiposTotales = 0;
    let equiposMantenimiento = 0;

    inventario.forEach(categoria => {
      equiposTotales += categoria.equipos.length;
      equiposMantenimiento += categoria.equipos.filter(e => e.estado === 'En mantenimiento').length;
    });

    // Respuesta final
    res.json({
      success: true,
      data: {
        kpis: {
          totalReservas,
          cambioReservas,
          ingresosTotales,
          cambioIngresos,
          equiposTotales,
          equiposMantenimiento,
          alertasStock: equiposStockBajo.length
        },
        reservasPorEstado: reservasPorEstadoFormatted,
        ingresosMensuales: ingresosMensualesFormatted,
        tiposEventos: tiposEventosFormatted,
        estadoInventario,
        equiposStockBajo: equiposStockBajoFormatted,
        usuariosNuevos: usuariosNuevosFormatted
      }
    });

  } catch (error) {
    console.error('Error al obtener datos del dashboard:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener datos del dashboard',
      error: error.message
    });
  }
};

/**
 * Obtener estadísticas específicas de reservas
 */
exports.getReservasStats = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const filter = {};
    if (startDate && endDate) {
      filter.creadoEn = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const stats = await Reserva.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$estado',
          count: { $sum: 1 },
          totalIngresos: { $sum: '$total' }
        }
      }
    ]);

    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Error al obtener estadísticas de reservas:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener estadísticas',
      error: error.message
    });
  }
};

/**
 * Obtener estadísticas de inventario
 */
exports.getInventarioStats = async (req, res) => {
  try {
    const inventario = await Inventario.find({});

    const stats = inventario.map(categoria => {
      const equipos = categoria.equipos;
      
      return {
        categoria: categoria.nombre,
        color: categoria.color,
        total: equipos.length,
        activos: equipos.filter(e => e.estado === 'Activo').length,
        mantenimiento: equipos.filter(e => e.estado === 'En mantenimiento').length,
        noDisponibles: equipos.filter(e => e.estado === 'No disponible' || e.estado === 'Inactivo').length,
        stockBajo: equipos.filter(e => e.stock <= e.stockMinimo).length
      };
    });

    res.json({
      success: true,
      data: stats
    });

  } catch (error) {
    console.error('Error al obtener estadísticas de inventario:', error);
    res.status(500).json({
      success: false,
      message: 'Error al obtener estadísticas de inventario',
      error: error.message
    });
  }
};

/**
 * Generar PDF con reporte del dashboard
 */
exports.generarReportePDF = async (req, res) => {
  try {
    const { timeRange = 'mes' } = req.query;
    const PDFDocument = require('pdfkit');
    const fs = require('fs');
    const path = require('path');

    // Calcular fechas según el rango de tiempo
    const now = new Date();
    let startDate = new Date();
    
    switch(timeRange) {
      case 'semana':
        startDate.setDate(now.getDate() - 7);
        break;
      case 'mes':
        startDate.setMonth(now.getMonth() - 1);
        break;
      case 'trimestre':
        startDate.setMonth(now.getMonth() - 3);
        break;
      case 'año':
        startDate.setFullYear(now.getFullYear() - 1);
        break;
      default:
        startDate.setMonth(now.getMonth() - 1);
    }

    // Obtener todos los datos necesarios
    // 1. Reservas por Estado
    const reservasPorEstado = await Reserva.aggregate([
      {
        $group: {
          _id: '$estado',
          cantidad: { $sum: 1 }
        }
      }
    ]);

    // 2. KPIs
    const totalReservas = await Reserva.countDocuments();
    const reservasPeriodoActual = await Reserva.countDocuments({
      creadoEn: { $gte: startDate }
    });

    const diffTime = now - startDate;
    const startDateAnterior = new Date(startDate.getTime() - diffTime);
    const reservasPeriodoAnterior = await Reserva.countDocuments({
      creadoEn: { $gte: startDateAnterior, $lt: startDate }
    });

    const cambioReservas = reservasPeriodoAnterior > 0 
      ? Math.round(((reservasPeriodoActual - reservasPeriodoAnterior) / reservasPeriodoAnterior) * 100)
      : 0;

    // Ingresos totales
    const ingresosResult = await Reserva.aggregate([
      {
        $match: {
          estado: { $in: ['confirmada', 'completada'] }
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$total' }
        }
      }
    ]);

    const ingresosTotales = ingresosResult.length > 0 ? ingresosResult[0].total : 0;

    // 3. Tipos de Eventos
    const tiposEventos = await Reserva.aggregate([
      {
        $match: {
          creadoEn: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$tipoEvento',
          cantidad: { $sum: 1 }
        }
      },
      {
        $sort: { cantidad: -1 }
      },
      {
        $limit: 5
      }
    ]);

    // 4. Inventario
    const inventario = await Inventario.find({});
    let equiposTotales = 0;
    let equiposMantenimiento = 0;

    inventario.forEach(categoria => {
      equiposTotales += categoria.equipos.length;
      equiposMantenimiento += categoria.equipos.filter(e => e.estado === 'En mantenimiento').length;
    });

    // 5. Equipos con stock bajo
    const equiposStockBajo = [];
    inventario.forEach(categoria => {
      categoria.equipos.forEach(equipo => {
        if (equipo.stock <= equipo.stockMinimo && equipo.estado !== 'Inactivo') {
          equiposStockBajo.push({
            nombre: equipo.nombre,
            stock: equipo.stock,
            stockMinimo: equipo.stockMinimo,
            categoria: categoria.nombre
          });
        }
      });
    });

    // Crear el PDF
    const doc = new PDFDocument({ 
      margin: 50, 
      size: 'A4',
      bufferPages: true
    });

    // Configurar headers para descarga
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=souno-reporte-${timeRange}-${Date.now()}.pdf`);

    // Pipe del PDF a la respuesta
    doc.pipe(res);

    // Función auxiliar para formatear precios
    const formatPrice = (price) => 
      new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: 0,
      }).format(price);

    // Función auxiliar para formatear fechas
    const formatDate = (date) => 
      new Intl.DateTimeFormat('es-CO', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      }).format(date);

    const rangoTexto = {
      'semana': 'Última Semana',
      'mes': 'Último Mes',
      'trimestre': 'Último Trimestre',
      'año': 'Último Año'
    };

    // ==================== ENCABEZADO ====================
    // Logo/Nombre de la empresa
    doc.fontSize(28)
       .fillColor('#6366f1')
       .font('Helvetica-Bold')
       .text('SOUNO LOGÍSTICA', { align: 'center' });
    
    doc.moveDown(0.3);
    
    doc.fontSize(20)
       .fillColor('#4f46e5')
       .font('Helvetica')
       .text('Reporte de Analytics', { align: 'center' });
    
    doc.moveDown(0.5);
    
    doc.fontSize(10)
       .fillColor('#666')
       .font('Helvetica')
       .text(`Generado el: ${formatDate(now)}`, { align: 'center' });
    
    doc.fontSize(9)
       .fillColor('#888')
       .text(`Período: ${rangoTexto[timeRange] || 'Último Mes'}`, { align: 'center' });

    doc.moveDown(1.5);

    // LÍNEA SEPARADORA PRINCIPAL
    doc.moveTo(50, doc.y)
       .lineTo(550, doc.y)
       .strokeColor('#6366f1')
       .lineWidth(3)
       .stroke();

    doc.moveDown(1);

    // ==================== KPIs PRINCIPALES ====================
    doc.fontSize(16)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text('Indicadores Clave de Rendimiento (KPIs)');

    doc.moveDown(1);

    // KPI Grid mejorado
    const kpiY = doc.y;
    const kpiWidth = 115;
    const kpiHeight = 85;
    const kpiSpacing = 20;

    // KPI 1: Total Reservas
    doc.roundedRect(50, kpiY, kpiWidth, kpiHeight, 5)
       .fillAndStroke('#f0f4ff', '#d4dbf9')
       .lineWidth(1.5);
    
    doc.fontSize(9)
       .fillColor('#6366f1')
       .font('Helvetica-Bold')
       .text('Total Reservas', 58, kpiY + 12, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(28)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text(totalReservas.toString(), 58, kpiY + 32, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(8)
       .fillColor(cambioReservas >= 0 ? '#10b981' : '#ef4444')
       .font('Helvetica')
       .text(`${cambioReservas >= 0 ? '↑' : '↓'} ${Math.abs(cambioReservas)}% vs período anterior`, 58, kpiY + 68, { width: kpiWidth - 16, align: 'left' });

    // KPI 2: Ingresos Totales
    const kpi2X = 50 + kpiWidth + kpiSpacing;
    doc.roundedRect(kpi2X, kpiY, kpiWidth, kpiHeight, 5)
       .fillAndStroke('#eff6ff', '#d4e4f9')
       .lineWidth(1.5);
    
    doc.fontSize(9)
       .fillColor('#3b82f6')
       .font('Helvetica-Bold')
       .text('Ingresos Totales', kpi2X + 8, kpiY + 12, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(14)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text(formatPrice(ingresosTotales), kpi2X + 8, kpiY + 35, { width: kpiWidth - 16, align: 'left' });

    // KPI 3: Equipos Totales
    const kpi3X = kpi2X + kpiWidth + kpiSpacing;
    doc.roundedRect(kpi3X, kpiY, kpiWidth, kpiHeight, 5)
       .fillAndStroke('#f0fdf4', '#d4f9e4')
       .lineWidth(1.5);
    
    doc.fontSize(9)
       .fillColor('#10b981')
       .font('Helvetica-Bold')
       .text('Equipos Totales', kpi3X + 8, kpiY + 12, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(28)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text(equiposTotales.toString(), kpi3X + 8, kpiY + 32, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(8)
       .fillColor('#f59e0b')
       .font('Helvetica')
       .text(`${equiposMantenimiento} en mantenimiento`, kpi3X + 8, kpiY + 68, { width: kpiWidth - 16, align: 'left' });

    // KPI 4: Alertas Stock
    const kpi4X = kpi3X + kpiWidth + kpiSpacing;
    doc.roundedRect(kpi4X, kpiY, kpiWidth, kpiHeight, 5)
       .fillAndStroke(equiposStockBajo.length > 0 ? '#fef2f2' : '#f0fdf4', equiposStockBajo.length > 0 ? '#f9d4d4' : '#d4f9e4')
       .lineWidth(1.5);
    
    doc.fontSize(9)
       .fillColor(equiposStockBajo.length > 0 ? '#ef4444' : '#10b981')
       .font('Helvetica-Bold')
       .text('Alertas Stock', kpi4X + 8, kpiY + 12, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(28)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text(equiposStockBajo.length.toString(), kpi4X + 8, kpiY + 32, { width: kpiWidth - 16, align: 'left' });
    
    doc.fontSize(8)
       .fillColor(equiposStockBajo.length > 0 ? '#ef4444' : '#10b981')
       .font('Helvetica')
       .text(equiposStockBajo.length > 0 ? 'Requiere atención' : 'Todo en orden', kpi4X + 8, kpiY + 68, { width: kpiWidth - 16, align: 'left' });

    doc.y = kpiY + kpiHeight + 30;

    // ==================== DISTRIBUCIÓN DE RESERVAS ====================
    doc.fontSize(14)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text('Distribución de Reservas por Estado');

    doc.moveDown(0.5);

    const estadosMap = {
      'pendiente': 'Pendiente',
      'confirmada': 'Confirmada',
      'en_proceso': 'En Proceso',
      'completada': 'Completada',
      'cancelada': 'Cancelada',
      'rechazada': 'Rechazada'
    };

    const estadosColors = {
      'pendiente': '#f59e0b',
      'confirmada': '#10b981',
      'en_proceso': '#3b82f6',
      'completada': '#8b5cf6',
      'cancelada': '#ef4444',
      'rechazada': '#6b7280'
    };

    reservasPorEstado.forEach((reserva) => {
      const nombreEstado = estadosMap[reserva._id] || reserva._id;
      const color = estadosColors[reserva._id] || '#6b7280';
      
      // Punto de color
      doc.circle(60, doc.y + 6, 3)
         .fillColor(color)
         .fill();
      
      doc.fontSize(10)
         .fillColor('#4b5563')
         .font('Helvetica')
         .text(`${nombreEstado}: `, 70, doc.y, { continued: true })
         .fillColor('#1f2937')
         .font('Helvetica-Bold')
         .text(`${reserva.cantidad} reservas`);
      
      doc.moveDown(0.5);
    });

    doc.moveDown(1);

    // ==================== TIPOS DE EVENTOS ====================
    doc.fontSize(14)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text('Tipos de Eventos Más Populares');

    doc.moveDown(0.5);

    if (tiposEventos.length > 0) {
      tiposEventos.forEach((evento, index) => {
        doc.fontSize(10)
           .fillColor('#6366f1')
           .font('Helvetica-Bold')
           .text(`${index + 1}. `, { continued: true })
           .fillColor('#4b5563')
           .font('Helvetica')
           .text(`${evento._id || 'Sin categoría'}: `, { continued: true })
           .fillColor('#1f2937')
           .font('Helvetica-Bold')
           .text(`${evento.cantidad} eventos`);
        
        doc.moveDown(0.5);
      });
    } else {
      doc.fontSize(10)
         .fillColor('#9ca3af')
         .font('Helvetica')
         .text('No hay datos de eventos en este período');
    }

    doc.moveDown(1);

    // ==================== EQUIPOS CON STOCK BAJO ====================
    if (equiposStockBajo.length > 0) {
      // Fondo de alerta
      doc.roundedRect(50, doc.y, 500, 20, 5)
         .fillColor('#fef2f2')
         .fill();

      doc.fontSize(14)
         .fillColor('#ef4444')
         .font('Helvetica-Bold')
         .text('⚠ Equipos con Stock Bajo (Acción Requerida)', 60, doc.y + 5);

      doc.moveDown(1.5);

      equiposStockBajo.slice(0, 10).forEach((equipo) => {
        const porcentaje = (equipo.stock / equipo.stockMinimo) * 100;
        const urgenciaColor = porcentaje <= 30 ? '#ef4444' : porcentaje <= 60 ? '#f59e0b' : '#3b82f6';
        
        doc.fontSize(10)
           .fillColor('#4b5563')
           .font('Helvetica')
           .text(`• ${equipo.nombre}`, { continued: true })
           .fillColor('#9ca3af')
           .text(` (${equipo.categoria}): `, { continued: true })
           .fillColor(urgenciaColor)
           .font('Helvetica-Bold')
           .text(`${equipo.stock} / ${equipo.stockMinimo} unidades`);
        
        doc.moveDown(0.5);
      });

      doc.moveDown(1);
    }

    // ==================== ESTADO DEL INVENTARIO ====================
    doc.fontSize(14)
       .fillColor('#1f2937')
       .font('Helvetica-Bold')
       .text('Estado del Inventario por Categoría');

    doc.moveDown(0.5);

    inventario.forEach(categoria => {
      const totalEquipos = categoria.equipos.length;
      const disponibles = categoria.equipos.filter(e => e.estado === 'Activo').length;
      
      const porcentajeDisponible = totalEquipos > 0 ? Math.round((disponibles / totalEquipos) * 100) : 0;

      doc.fontSize(10)
         .fillColor('#4b5563')
         .font('Helvetica')
         .text(`• ${categoria.nombre}: `, { continued: true })
         .fillColor('#10b981')
         .font('Helvetica-Bold')
         .text(`${porcentajeDisponible}% disponible `, { continued: true })
         .fillColor('#9ca3af')
         .font('Helvetica')
         .text(`(${disponibles}/${totalEquipos} equipos)`);
      
      doc.moveDown(0.5);
    });

    // ==================== FOOTER ====================
    const footerY = doc.page.height - 80;
    doc.y = footerY;

    doc.moveTo(50, doc.y)
       .lineTo(550, doc.y)
       .strokeColor('#e5e7eb')
       .lineWidth(1)
       .stroke();

    doc.moveDown(0.5);

    // Logo/Nombre empresa en footer
    doc.fontSize(10)
       .fillColor('#6366f1')
       .font('Helvetica-Bold')
       .text('SOUNO LOGÍSTICA', { align: 'center' });

    doc.fontSize(8)
       .fillColor('#9ca3af')
       .font('Helvetica')
       .text('Sistema de Gestión de Reservas y Analytics', { align: 'center' });
    
    doc.moveDown(0.3);
    
    doc.fontSize(7)
       .fillColor('#cbd5e1')
       .text(`Reporte generado automáticamente | ${formatDate(now)}`, { align: 'center' });

    // Finalizar el documento
    doc.end();

  } catch (error) {
    console.error('Error al generar el PDF:', error);
    
    // Si ya se enviaron headers, no podemos enviar JSON
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        message: 'Error al generar el reporte PDF',
        error: error.message
      });
    }
  }
};