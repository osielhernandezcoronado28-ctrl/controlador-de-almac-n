const CLAVE = 'control-almacen-v1';
let datos = cargar();
const formatoDinero = valor => new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(valor);

function cargar() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE));
    return guardado && Array.isArray(guardado.productos)
      ? {
          productos: guardado.productos,
          ventasSemana: Number(guardado.ventasSemana) || 0,
          presupuesto: Number(guardado.presupuesto) || 0
        }
      : { productos: [], ventasSemana: 0, presupuesto: 0 };
  } catch { return { productos: [], ventasSemana: 0, presupuesto: 0 }; }
}

function guardar() { localStorage.setItem(CLAVE, JSON.stringify(datos)); }

function cantidadPorReponer(producto) {
  const pendientes = Number(producto.reabastecimientoPendiente) || 0;
  return Math.max(0, producto.minimo - producto.existencia - pendientes);
}

function animarPresupuesto() {
  const tarjeta = document.getElementById('presupuesto');
  tarjeta.classList.remove('pulso');
  void tarjeta.offsetWidth;
  tarjeta.classList.add('pulso');
}

function crearCampoEdicion(valor, etiqueta, tipo = 'text', paso = '1') {
  const campo = document.createElement('input');
  campo.type = tipo;
  campo.value = valor;
  campo.required = true;
  campo.className = 'edicion-dato';
  campo.setAttribute('aria-label', etiqueta);
  if (tipo === 'number') {
    campo.min = '0';
    campo.step = paso;
  } else {
    campo.maxLength = 60;
  }
  return campo;
}

function editarProducto(fila, producto) {
  const campos = [
    crearCampoEdicion(producto.nombre, 'Nombre del producto'),
    crearCampoEdicion(producto.ubicacion || '', 'Ubicación'),
    crearCampoEdicion(producto.existencia, 'Existencias', 'number'),
    crearCampoEdicion(producto.minimo, 'Stock mínimo', 'number'),
    crearCampoEdicion(producto.costo, 'Costo unitario', 'number', '0.01')
  ];
  fila.replaceChildren();
  campos.slice(0, 4).forEach(campo => {
    const celda = document.createElement('td');
    celda.appendChild(campo);
    fila.appendChild(celda);
  });
  const enPedido = document.createElement('td');
  enPedido.textContent = Number(producto.reabastecimientoPendiente) || 0;
  fila.appendChild(enPedido);
  const reposicion = document.createElement('td');
  reposicion.textContent = cantidadPorReponer(producto);
  fila.appendChild(reposicion);
  const costo = document.createElement('td');
  costo.appendChild(campos[4]);
  fila.appendChild(costo);
  const acciones = document.createElement('td');
  const guardarEdicion = document.createElement('button');
  guardarEdicion.type = 'button';
  guardarEdicion.className = 'accion';
  guardarEdicion.textContent = 'Guardar';
  guardarEdicion.addEventListener('click', () => {
    const invalido = campos.find(campo => !campo.checkValidity());
    if (invalido) {
      invalido.reportValidity();
      return;
    }
    const nombre = campos[0].value.trim();
    const ubicacion = campos[1].value.trim();
    const campoVacio = !nombre ? campos[0] : !ubicacion ? campos[1] : null;
    if (campoVacio) {
      campoVacio.setCustomValidity('Este campo es obligatorio.');
      campoVacio.reportValidity();
      campoVacio.setCustomValidity('');
      return;
    }
    const existencia = Number(campos[2].value);
    if (existencia !== producto.existencia) producto.reabastecimientoPendiente = 0;
    producto.nombre = nombre;
    producto.ubicacion = ubicacion;
    producto.existencia = existencia;
    producto.minimo = Number(campos[3].value);
    producto.costo = Number(campos[4].value);
    guardar();
    actualizar();
  });
  const cancelarEdicion = document.createElement('button');
  cancelarEdicion.type = 'button';
  cancelarEdicion.className = 'accion';
  cancelarEdicion.textContent = 'Cancelar';
  cancelarEdicion.addEventListener('click', actualizar);
  acciones.append(guardarEdicion, cancelarEdicion);
  fila.appendChild(acciones);
}

function actualizar() {
  const lista = document.getElementById('lista');
  lista.replaceChildren();
  let totalReponer = 0;
  const consulta = document.getElementById('buscador').value.trim().toLocaleLowerCase('es-MX');
  datos.productos.forEach((producto, indice) => {
    const cantidad = cantidadPorReponer(producto);
    totalReponer += cantidad * producto.costo;
    const coincide = `${producto.nombre} ${producto.ubicacion || ''}`.toLocaleLowerCase('es-MX').includes(consulta);
    if (!coincide) return;
    const fila = document.createElement('tr');
    const valores = [
      producto.nombre,
      producto.ubicacion || 'Sin ubicación',
      producto.existencia,
      producto.minimo,
      Number(producto.reabastecimientoPendiente) || 0,
      cantidad,
      formatoDinero(producto.costo)
    ];
    valores.forEach((valor, columna) => {
      const celda = document.createElement('td');
      celda.textContent = valor;
      if (columna === 5 && cantidad > 0) celda.className = 'bajo';
      fila.appendChild(celda);
    });
    const acciones = document.createElement('td');
    const vender = document.createElement('button');
    vender.type = 'button'; vender.className = 'accion'; vender.textContent = 'Registrar venta';
    vender.disabled = producto.existencia <= 0;
    vender.addEventListener('click', () => {
      if (producto.existencia > 0) { producto.existencia--; datos.ventasSemana++; guardar(); actualizar(); }
    });
    const borrar = document.createElement('button');
    borrar.type = 'button'; borrar.className = 'accion'; borrar.textContent = 'Eliminar';
    borrar.addEventListener('click', () => { datos.productos.splice(indice, 1); guardar(); actualizar(); });
    const editar = document.createElement('button');
    editar.type = 'button'; editar.className = 'accion'; editar.textContent = 'Editar';
    editar.addEventListener('click', () => editarProducto(fila, producto));
    acciones.append(vender, editar, borrar); fila.appendChild(acciones); lista.appendChild(fila);
  });
  totalReponer = Math.round(totalReponer * 100) / 100;
  document.getElementById('presupuesto').textContent = formatoDinero(datos.presupuesto ?? 0);
  document.getElementById('reabastecer').textContent = formatoDinero(totalReponer);
  document.getElementById('ventas').textContent = datos.ventasSemana;
  document.getElementById('costoReabastecimiento').value = formatoDinero(totalReponer);
  const botonReabastecimiento = document.getElementById('registrarReabastecimiento');
  const mensajeReabastecimiento = document.getElementById('mensajeReabastecimiento');
  botonReabastecimiento.disabled = totalReponer <= 0 || totalReponer > (datos.presupuesto ?? 0);
  mensajeReabastecimiento.textContent = totalReponer <= 0
    ? 'No hay productos pendientes de reabastecer.'
    : totalReponer > (datos.presupuesto ?? 0)
      ? 'El presupuesto disponible no alcanza para este reabastecimiento.'
      : 'El costo estimado se descontará del presupuesto al confirmar.';
  const mensajeVacio = document.getElementById('mensajeVacio');
  mensajeVacio.hidden = datos.productos.length > 0 && lista.children.length > 0;
  mensajeVacio.textContent = datos.productos.length === 0
    ? 'Aún no hay productos registrados.'
    : 'No se encontraron productos con esa búsqueda.';
}

document.getElementById('formulario').addEventListener('submit', evento => {
  evento.preventDefault();
  const nombre = document.getElementById('nombre').value.trim();
  const ubicacion = document.getElementById('ubicacion').value.trim();
  const existencia = Number(document.getElementById('existencia').value);
  const minimo = Number(document.getElementById('minimo').value);
  const costo = Number(document.getElementById('costo').value);
  if (!nombre || !ubicacion || existencia < 0 || minimo < 0 || costo < 0) return;
  datos.productos.push({ nombre, ubicacion, existencia, minimo, costo, reabastecimientoPendiente: 0 });
  document.getElementById('buscador').value = '';
  guardar(); actualizar(); evento.target.reset();
});

document.getElementById('formularioPresupuesto').addEventListener('submit', evento => {
  evento.preventDefault();
  const presupuesto = Number(document.getElementById('presupuestoInput').value);
  if (presupuesto < 0) return;
  datos.presupuesto = presupuesto;
  guardar();
  actualizar();
  document.getElementById('presupuestoInput').value = presupuesto;
  animarPresupuesto();
});

document.getElementById('eliminarPresupuesto').addEventListener('click', () => {
  datos.presupuesto = 0;
  document.getElementById('presupuestoInput').value = '';
  guardar();
  actualizar();
  animarPresupuesto();
});

document.getElementById('buscador').addEventListener('input', actualizar);
document.getElementById('registrarReabastecimiento').addEventListener('click', () => {
  const cantidades = datos.productos.map(cantidadPorReponer);
  const costo = Math.round(datos.productos.reduce((total, producto, indice) => {
    return total + cantidades[indice] * producto.costo;
  }, 0) * 100) / 100;
  if (costo <= 0 || costo > (datos.presupuesto ?? 0)) return;
  datos.presupuesto = Math.round(((datos.presupuesto ?? 0) - costo) * 100) / 100;
  datos.productos.forEach((producto, indice) => {
    producto.reabastecimientoPendiente = (Number(producto.reabastecimientoPendiente) || 0) + cantidades[indice];
  });
  guardar();
  actualizar();
  animarPresupuesto();
});

document.getElementById('reiniciarDatos').addEventListener('click', () => {
  if (!window.confirm('¿Deseas reiniciar presupuesto, productos y ventas a cero?')) return;
  datos = { productos: [], ventasSemana: 0, presupuesto: 0 };
  document.getElementById('presupuestoInput').value = '';
  document.getElementById('formulario').reset();
  guardar();
  actualizar();
  animarPresupuesto();
});

actualizar();
document.getElementById('presupuestoInput').value = datos.presupuesto || '';

const pantallaInicio = document.getElementById('pantallaInicio');
pantallaInicio.addEventListener('animationend', evento => {
  if (evento.target === pantallaInicio && evento.animationName === 'salidaPantalla') {
    pantallaInicio.remove();
  }
});
