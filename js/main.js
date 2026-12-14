const VISTA_SOLO_COTIZACION = document.documentElement.classList.contains('solo-cotizacion');
const WHATSAPP_NUMERO = '541164902019';
const MENSAJE_INICIAL_WHATSAPP = 'Hola Embalajes GB, quiero hacer una consulta/cotización.';
const CATEGORIAS_PUBLICAS = [
  'Todas',
  'Bolsas camiseta',
  'Bolsas consorcio / residuo',
  'Bolsas PP / cristal',
  'Friselina',
  'Cintas',
  'Laminas / rollos',
  'Medidas especiales',
  'Otros',
];

const catalogoImagenesProductos = window.IMAGENES_PRODUCTOS_GB || {};
const productosImagenes = Array.isArray(catalogoImagenesProductos.productos)
  ? catalogoImagenesProductos.productos
  : [];
function escaparHtml(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function formatearPrecio(valor) {
  if (valor === null || valor === undefined || valor === '') return '';
  const numero = typeof valor === 'number'
    ? valor
    : Number(String(valor).replace(/\./g, '').replace(',', '.'));
  if (!Number.isFinite(numero)) return String(valor);
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(numero).replace('ARS', '$').trim();
}

function partesPrecio(precioFormateado) {
  const texto = String(precioFormateado || '').trim();
  const match = texto.match(/^(\$)\s*(.+)$/);
  if (!match) return { simbolo: texto ? '$' : '', importe: texto.replace(/^\$\s*/, '') };
  return { simbolo: match[1], importe: match[2] };
}

function normalizarBusqueda(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function normalizarRelacionadosExactos(valores) {
  if (!Array.isArray(valores)) return [];
  return valores.map(normalizarBusqueda).filter(Boolean);
}

function normalizarRelacionadosIncluye(valores) {
  if (!Array.isArray(valores)) return [];
  return valores.map(normalizarBusqueda).filter(Boolean);
}

function coincideRelacionExactaArticulo(articulo, relacionadosExactos) {
  if (!relacionadosExactos.length) return true;
  const claves = [
    articulo.articulo,
    articulo.codigo,
    articulo.nombre,
  ].map(normalizarBusqueda).filter(Boolean);
  return relacionadosExactos.some((relacionado) => claves.includes(relacionado));
}

function coincideRelacionIncluyeArticulo(articulo, relacionadosIncluye) {
  if (!relacionadosIncluye.length) return true;
  return relacionadosIncluye.every((relacionado) => articulo.textoBusqueda.includes(relacionado));
}

function productoImagenPorId(id) {
  return productosImagenes.find((producto) => producto.id === id) || null;
}

function rutaImagenProducto(producto) {
  if (!producto?.archivo) return '';
  return `${catalogoImagenesProductos.basePath || ''}${producto.archivo}`;
}

function escaparRegExp(valor) {
  return String(valor).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function contieneTermino(textoNormalizado, termino) {
  const terminoNormalizado = normalizarBusqueda(termino);
  if (!terminoNormalizado) return false;
  if (terminoNormalizado.length <= 3) {
    const patron = new RegExp(`(^|[^a-z0-9])${escaparRegExp(terminoNormalizado)}($|[^a-z0-9])`);
    return patron.test(textoNormalizado);
  }
  return textoNormalizado.includes(terminoNormalizado);
}

function puntajeImagenArticulo(textoNormalizado, producto) {
  const reglas = Array.isArray(producto.reglas) ? producto.reglas : [];
  let puntaje = 0;

  reglas.forEach((regla) => {
    const terminos = Array.isArray(regla) ? regla : [regla];
    if (terminos.every((termino) => contieneTermino(textoNormalizado, termino))) {
      puntaje = Math.max(puntaje, terminos.length * 10);
    }
  });

  const busqueda = normalizarBusqueda(producto.busqueda || producto.titulo || '');
  busqueda.split(/\s+/).forEach((termino) => {
    if (contieneTermino(textoNormalizado, termino)) puntaje += 1;
  });

  return puntaje;
}

function imagenParaArticulo(articulo) {
  const texto = normalizarBusqueda([
    articulo.articulo,
    articulo.nombre,
    articulo.codigo,
    articulo.descripcion,
    articulo.categoria,
  ].join(' '));

  return productosImagenes
    .map((producto) => ({ producto, puntaje: puntajeImagenArticulo(texto, producto) }))
    .filter((resultado) => resultado.puntaje > 0)
    .sort((a, b) => b.puntaje - a.puntaje)[0]?.producto || null;
}

function urlWhatsApp(mensaje) {
  return `https://wa.me/${WHATSAPP_NUMERO}?text=${encodeURIComponent(mensaje)}`;
}

function mensajeProductoImagen(producto) {
  return [
    'Hola Embalajes GB, quiero consultar por este producto.',
    `Producto: ${producto.titulo}`,
    `Familia: ${producto.familia}`,
    `Descripcion: ${producto.descripcion}`,
  ].join('\n');
}

function tarjetaProductoDestacado(producto) {
  return `
    <article class="tarjeta-producto-web">
      <img src="${escaparHtml(rutaImagenProducto(producto))}" alt="${escaparHtml(producto.titulo)}" loading="lazy" />
      <div>
        <span class="familia-producto-web">${escaparHtml(producto.familia)}</span>
        <h3>${escaparHtml(producto.titulo)}</h3>
      </div>
      <p>${escaparHtml(producto.descripcion)}</p>
      <div class="acciones-producto-web">
        <button type="button" class="boton-ver-relacionados" data-producto="${escaparHtml(producto.id)}" data-busqueda="${escaparHtml(producto.filtroLista || producto.busqueda || producto.titulo)}">Ver relacionados</button>
        <button type="button" class="boton-consultar-producto" data-producto="${escaparHtml(producto.id)}">Consultar</button>
      </div>
    </article>
  `;
}

function renderizarProductosDestacados() {
  const contenedor = document.getElementById('productosDestacadosWeb');
  if (!contenedor || !productosImagenes.length) return;

  contenedor.innerHTML = productosImagenes.map(tarjetaProductoDestacado).join('');
  contenedor.addEventListener('click', (evento) => {
    const botonRelacionados = evento.target.closest('.boton-ver-relacionados');
    if (botonRelacionados) {
      const producto = productoImagenPorId(botonRelacionados.dataset.producto);
      const relacionadosExactos = Array.isArray(producto?.relacionadosExactos)
        ? producto.relacionadosExactos
        : [];
      const relacionadosIncluye = Array.isArray(producto?.relacionadosIncluye)
        ? producto.relacionadosIncluye
        : [];
      const tieneRelacionDefinida = relacionadosExactos.length || relacionadosIncluye.length;
      document.dispatchEvent(new CustomEvent('gb:filtrar-relacionados', {
        detail: {
          busqueda: tieneRelacionDefinida ? '' : (botonRelacionados.dataset.busqueda || ''),
          relacionadosExactos,
          relacionadosIncluye,
        },
      }));
      mostrarInicioListaPrecios();
      return;
    }

    const botonConsultar = evento.target.closest('.boton-consultar-producto');
    if (!botonConsultar) return;
    const producto = productoImagenPorId(botonConsultar.dataset.producto);
    if (!producto) return;
    window.open(urlWhatsApp(mensajeProductoImagen(producto)), '_blank', 'noopener');
  });
}

function categoriaInferida(articulo) {
  const texto = ` ${normalizarBusqueda([articulo.articulo, articulo.codigo, articulo.nombre, articulo.descripcion].join(' '))} `;
  const reglas = [
    ['Bolsas camiseta', ['camiseta']],
    ['Bolsas consorcio / residuo', ['consorcio', 'residuo', 'basura']],
    ['Bolsas PP / cristal', [' pp ', 'polipropileno', 'cristal', 'bopp', 'celofan']],
    ['Friselina', ['friselina', 'frizelina', 'tnt']],
    ['Cintas', ['cinta', 'adhesiva', 'embalar']],
    ['Laminas / rollos', ['lamina', 'rollo', 'bobina', 'film', 'stretch']],
    ['Medidas especiales', ['especial', 'a medida', 'medida especial']],
  ];
  const encontrada = reglas.find(([, palabras]) => palabras.some((palabra) => texto.includes(palabra)));
  return encontrada ? encontrada[0] : 'Otros';
}

function unidadPublica(articulo) {
  const unidad = String(articulo.unidad || articulo.tipo_cantidad || articulo.medida_unidad || '').trim();
  if (!unidad) return 'unidad';
  if (normalizarBusqueda(unidad).includes('peso')) return 'kg';
  return unidad;
}

function normalizarArticuloPublico(articulo, indice) {
  const codigo = String(articulo.codigo || articulo.articulo || articulo.nombre || '').trim();
  const nombre = String(articulo.articulo || articulo.nombre || codigo).trim();
  const descripcion = String(articulo.descripcion || '').trim();
  const precioFormateado = articulo.precio_formateado || formatearPrecio(articulo.precio);
  const precioMinorista = articulo.precio_minorista ?? articulo.precio ?? '';
  const precioMinoristaFormateado = articulo.precio_minorista_formateado || articulo.precio_formateado || formatearPrecio(precioMinorista);
  const precioMayorista = articulo.precio_mayorista ?? articulo.precio ?? '';
  const precioMayoristaFormateado = articulo.precio_mayorista_formateado || formatearPrecio(precioMayorista);
  const precioBulto = articulo.precio_bulto ?? null;
  const precioBultoFormateado = precioBulto !== null && precioBulto !== undefined
    ? (articulo.precio_bulto_formateado || formatearPrecio(precioBulto))
    : '';
  const cantidadBulto = articulo.cantidad_bulto ?? articulo.cantidad_por_bulto ?? articulo.unidades_por_bulto ?? '';
  const cantidadBultoFormateada = articulo.cantidad_bulto_formateada || articulo.cantidad_por_bulto_formateada || '';
  const base = {
    indice,
    articulo: nombre,
    articulo_visual: articulo.articulo_visual || '',
    codigo,
    nombre,
    descripcion,
    presentacion: articulo.presentacion || '',
    precio: articulo.precio ?? '',
    precio_formateado: precioFormateado,
    precio_minorista: precioMinorista,
    precio_minorista_formateado: precioMinoristaFormateado,
    precio_mayorista: precioMayorista,
    precio_mayorista_formateado: precioMayoristaFormateado,
    minorista_por_una: articulo.minorista_por_una,
    mayorista_por_una: articulo.mayorista_por_una,
    precio_bulto: precioBulto,
    precio_bulto_formateado: precioBultoFormateado,
    cantidad_bulto: cantidadBulto,
    cantidad_por_bulto: articulo.cantidad_por_bulto ?? cantidadBulto,
    unidades_por_bulto: articulo.unidades_por_bulto ?? cantidadBulto,
    cantidad_bulto_formateada: cantidadBultoFormateada,
    cantidad_por_bulto_formateada: articulo.cantidad_por_bulto_formateada || cantidadBultoFormateada,
    unidad: unidadPublica(articulo),
    categoria: CATEGORIAS_PUBLICAS.includes(articulo.categoria) ? articulo.categoria : '',
    resaltado: articulo.resaltado === true || articulo.resaltado_lista_precios === true,
  };
  base.categoria = base.categoria || categoriaInferida(base);
  base.textoBusqueda = textoBusquedaArticulo(base);
  return base;
}

function textoVisualLista(valor) {
  return String(valor ?? '').replace(/\s+/g, ' ').trim();
}

function removerPresentacionNombreLista(nombre) {
  return textoVisualLista(nombre)
    .replace(/\s*\(\s*(?:pack\s*)?x\s*\d+\s*u(?:nidades?)?\s*\)\s*/gi, ' ')
    .replace(/\s*\(\s*\d+\s*u(?:nidades?)?\s*\)\s*/gi, ' ')
    .replace(/\s*-\s*\(\s*(?:pack|bulto)\s*x\s*\d+\s*(?:rollos?|packs?|paquetes?|unidades?|u|kg|kilos?|cajas?)\s*\)\s*$/gi, ' ')
    .replace(/\s*-\s*(?:pack\s*)?x\s*\d+\s*u(?:nidades?)?\s*$/gi, ' ')
    .replace(/\s*-\s*(?:pack|bulto)\s*x\s*\d+\s*(?:rollos?|packs?|paquetes?|unidades?|u|kg|kilos?|cajas?)\s*$/gi, ' ')
    .replace(/\s*-\s*precio\s*x\s*kg\s*$/gi, ' ')
    .replace(/\s*-\s*x\s*\d+\s*u(?:nidades?)?\s*$/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function descripcionEsBultoLista(descripcion) {
  const texto = textoVisualLista(descripcion);
  return /^bulto\b/i.test(texto)
    || /^\(\s*(?:pack|bulto)\s*x\s*\d+\s*(?:rollos?|packs?|paquetes?|unidades?|u|kg|kilos?|cajas?)\s*\)$/i.test(texto)
    || /^(?:pack|bulto)\s*x\s*\d+\s*(?:rollos?|packs?|paquetes?|unidades?|u|kg|kilos?|cajas?)$/i.test(texto);
}

function articuloVisualLista(articulo) {
  const nombre = removerPresentacionNombreLista(articulo.articulo || articulo.nombre || articulo.codigo || '');
  const descripcion = textoVisualLista(articulo.descripcion || '');
  if (!descripcion || descripcionEsBultoLista(descripcion)) return nombre || '-';
  const nombreNormalizado = normalizarBusqueda(nombre);
  const descripcionNormalizada = normalizarBusqueda(descripcion);
  if (!descripcionNormalizada || nombreNormalizado.includes(descripcionNormalizada)) return nombre || '-';
  return `${nombre} - ${descripcion}`;
}

function articuloVisualPublicoLista(articulo) {
  const visualDirecto = textoVisualLista(articulo.articulo_visual || '');
  const visualLimpio = articuloVisualLista(articulo);
  if (!visualDirecto) return visualLimpio;

  const visualDirectoNormalizado = normalizarBusqueda(removerPresentacionNombreLista(visualDirecto));
  const visualLimpioNormalizado = normalizarBusqueda(visualLimpio);
  if (visualDirectoNormalizado && visualDirectoNormalizado === visualLimpioNormalizado) {
    return visualLimpio;
  }
  return visualDirecto;
}

function contienePackCienLista(texto) {
  return /\(\s*(?:pack\s*)?x?\s*100\s*u(?:nidades?)?\s*\)/i.test(texto)
    || /\bpack\s*x\s*100\s*u(?:nidades?)?\b/i.test(texto)
    || /\bx\s*100\s*u(?:nidades?)?\b/i.test(texto);
}

function presentacionVisualLista(articulo) {
  const presentacionDirecta = textoVisualLista(articulo.presentacion || '');
  if (presentacionDirecta) return presentacionDirecta;
  const textoOriginal = [articulo.articulo, articulo.descripcion, articulo.unidad].map(textoVisualLista).join(' ');
  const texto = normalizarBusqueda(textoOriginal);
  const unidad = normalizarBusqueda(articulo.unidad || '');
  if (contienePackCienLista(textoOriginal)) return 'Pack x 100 u';
  if (unidad === 'kg' || unidad === 'kilo' || unidad === 'kilos') return '1 kg';
  if (/\bventa\s+por\s+kg\b|\bpor\s+kilo\b|\bx\s*kg\b/.test(texto)) return '1 kg';
  if (/\bcaja\b/.test(texto)) return 'Caja';
  if (/\brollo\b|\bbobina\b/.test(texto)) return 'Rollo';
  if (/\bpack\b|\bpaquete\b/.test(texto)) return 'Pack';
  return 'Unidad';
}

function unidadCantidadBultoLista(unidad, cantidad) {
  const texto = normalizarBusqueda(unidad);
  const numero = Number(String(cantidad).replace(',', '.'));
  const singular = Number.isFinite(numero) && numero === 1;
  if (/^u$|^unid/.test(texto)) return singular ? 'unidad' : 'unidades';
  if (/^pack|^paquete/.test(texto)) return singular ? 'pack' : 'packs';
  if (/^kilo|^kg/.test(texto)) return 'kg';
  if (/^rollo/.test(texto)) return singular ? 'rollo' : 'rollos';
  if (/^caja/.test(texto)) return singular ? 'caja' : 'cajas';
  return textoVisualLista(unidad);
}

function cantidadPorBultoVisualLista(articulo) {
  const cantidadFormateada = textoVisualLista(articulo.cantidad_bulto_formateada || articulo.cantidad_por_bulto_formateada || '');
  if (cantidadFormateada) return cantidadFormateada;
  const cantidadDirecta = [
    articulo.cantidad_bulto,
    articulo.cantidad_por_bulto,
    articulo.unidades_por_bulto,
  ].find((valor) => valor !== undefined && valor !== null && String(valor).trim() !== '');

  if (cantidadDirecta !== undefined && cantidadDirecta !== null && String(cantidadDirecta).trim() !== '') {
    const presentacion = presentacionVisualLista(articulo);
    const unidad = presentacion === '1 kg' ? 'kg' : presentacion.toLowerCase();
    return `${String(cantidadDirecta).replace('.', ',')} ${unidadCantidadBultoLista(unidad, cantidadDirecta)}`;
  }

  const descripcion = textoVisualLista(articulo.descripcion || '');
  const patrones = [
    /\bbulto\s+(?:de\s+)?(\d+(?:[.,]\d+)?)\s*(packs?|paquetes?|unidades?|u|kg|kilos?|rollos?|cajas?)\b/i,
    /\b(\d+(?:[.,]\d+)?)\s*(packs?|paquetes?|unidades?|u|kg|kilos?|rollos?|cajas?)\s*(?:por|x)\s*bulto\b/i,
  ];
  for (const patron of patrones) {
    const match = descripcion.match(patron);
    if (match) return `${match[1].replace('.', ',')} ${unidadCantidadBultoLista(match[2], match[1])}`;
  }
  return '-';
}

function precioBultoVisualLista(articulo) {
  const texto = textoVisualLista(articulo.precio_bulto_formateado || '');
  if (!texto) return '-';
  const normalizado = normalizarBusqueda(texto);
  if (normalizado === 'no vende por bulto' || normalizado === 'null' || normalizado === 'undefined') return '-';
  return texto;
}

function condicionVisualLista(articulo) {
  const cantidad = textoVisualLista(
    articulo.cantidad_bulto_formateada
    || articulo.cantidad_por_bulto_formateada
    || cantidadPorBultoVisualLista(articulo)
  );
  if (!cantidad || cantidad === '-' || /no vende por bulto/i.test(cantidad)) return '-';
  if (/^bulto\b/i.test(cantidad)) return cantidad;
  return `Bulto x ${cantidad}`;
}

function adaptarVisualLista(articulo) {
  return {
    articulo: articuloVisualPublicoLista(articulo),
    presentacion: textoVisualLista(articulo.presentacion || '') || presentacionVisualLista(articulo),
    precioMinorista: articulo.precio_minorista_formateado || articulo.precio_formateado || formatearPrecio(articulo.precio_minorista ?? articulo.precio),
    precioMayorista: articulo.precio_mayorista_formateado || formatearPrecio(articulo.precio_mayorista ?? articulo.precio),
    condicion: condicionVisualLista(articulo),
  };
}
function textoBusquedaArticulo(articulo) {
  return normalizarBusqueda([
    articulo.articulo,
    articulo.codigo,
    articulo.nombre,
    articulo.descripcion,
    articulo.presentacion,
    articulo.cantidad_bulto_formateada,
    articulo.cantidad_por_bulto_formateada,
    articulo.precio_formateado,
    articulo.precio_minorista,
    articulo.precio_minorista_formateado,
    articulo.precio_mayorista,
    articulo.precio_mayorista_formateado,
    articulo.precio,
    articulo.precio_bulto_formateado,
    articulo.precio_bulto,
    articulo.unidad,
    articulo.categoria,
  ].join(' '));
}

function mensajeProducto(articulo) {
  const precioMinorista = articulo.precio_minorista_formateado || articulo.precio_formateado || formatearPrecio(articulo.precio_minorista ?? articulo.precio) || 'A consultar';
  const precioMayorista = articulo.precio_mayorista_formateado || formatearPrecio(articulo.precio_mayorista ?? articulo.precio) || 'A consultar';
  const condicion = condicionVisualLista(articulo);
  return [
    'Hola Embalajes GB, quiero consultar por este producto:',
    `Articulo/codigo: ${articulo.codigo || articulo.articulo || '-'}`,
    `Descripcion: ${articulo.descripcion || '-'}`,
    `Precio minorista: ${precioMinorista}`,
    `Precio mayorista: ${precioMayorista}`,
    ...(condicion !== '-' ? [`Condicion: ${condicion}`] : []),
    `Unidad: ${articulo.unidad || '-'}`,
  ].join('\n');
}

function comparacionPorUna(importe) {
  return importe
    ? `<small class="precio-por-una">Por 1 u · ${escaparHtml(importe)}</small>`
    : '';
}

function filaArticulo(articulo) {
  const visual = adaptarVisualLista(articulo);
  const precioMinorista = partesPrecio(visual.precioMinorista);
  const precioMayorista = partesPrecio(visual.precioMayorista);
  const condicionHtml = visual.condicion !== '-'
    ? `<span class="condicion-bulto">${escaparHtml(visual.condicion)}</span>`
    : '<span class="sin-precio-bulto">-</span>';
  const claseResaltado = articulo.resaltado ? ' class="articulo-destacado-web"' : '';
  const etiquetaResaltado = articulo.resaltado
    ? '<span class="etiqueta-destacado-web">Destacado</span>'
    : '';
  return `
    <tr${claseResaltado}>
      <td>
        <span class="nombre-articulo">${escaparHtml(visual.articulo)}</span>
        ${etiquetaResaltado}
      </td>
      <td class="presentacion-celda">${escaparHtml(visual.presentacion)}</td>
      <td class="precio-celda">
        <span class="precio-web"><span>${escaparHtml(precioMinorista.simbolo)}</span><strong>${escaparHtml(precioMinorista.importe)}</strong></span>
        ${comparacionPorUna(articulo.minorista_por_una)}
      </td>
      <td class="precio-celda">
        <span class="precio-web precio-mayorista-web"><span>${escaparHtml(precioMayorista.simbolo)}</span><strong>${escaparHtml(precioMayorista.importe)}</strong></span>
        ${comparacionPorUna(articulo.mayorista_por_una)}
      </td>
      <td class="cantidad-bulto-celda">
        ${condicionHtml}
      </td>
      <td class="consulta-celda"><button type="button" class="boton-consultar" data-indice="${articulo.indice}">Consultar</button></td>
    </tr>
  `;
}
let espaciadorListaPrecios;
let posicionNaturalListaPrecios = 0;
let encabezadoTablaPreciosFijo;
let articulosListaPrecios = [];
let reubicacionListaPreciosPendiente;
let reubicacionCotizacionPendiente;

function actualizarAlturaEncabezado() {
  const encabezado = document.querySelector('.encabezado');
  if (!encabezado) return;
  document.documentElement.style.setProperty('--altura-encabezado', `${encabezado.offsetHeight}px`);
}

function prepararEncabezadoListaPrecios() {
  const encabezadoLista = document.querySelector('.encabezado-lista-precios');
  if (!encabezadoLista) return;

  if (!espaciadorListaPrecios) {
    espaciadorListaPrecios = document.createElement('div');
    espaciadorListaPrecios.className = 'espaciador-lista-precios';
    encabezadoLista.before(espaciadorListaPrecios);
  }

  encabezadoLista.classList.remove('esta-fijo');
  espaciadorListaPrecios.classList.remove('activo');
  posicionNaturalListaPrecios = encabezadoLista.getBoundingClientRect().top + window.scrollY;
  actualizarEncabezadoListaPrecios();
}

function actualizarEncabezadoListaPrecios() {
  const encabezado = document.querySelector('.encabezado');
  const encabezadoLista = document.querySelector('.encabezado-lista-precios');
  if (!encabezado || !encabezadoLista || !espaciadorListaPrecios) return;

  const altoEncabezado = encabezado.getBoundingClientRect().height;
  const mainRect = document.querySelector('main')?.getBoundingClientRect();
  const espacioHorizontal = window.innerWidth <= 760 ? 16 : 24;
  const expandirEncabezado = window.innerWidth <= 760 ? 0 : espacioHorizontal;
  const izquierda = mainRect ? mainRect.left + espacioHorizontal : 0;
  const ancho = mainRect ? mainRect.width - (espacioHorizontal * 2) : window.innerWidth;
  const debeFijarse = window.scrollY + altoEncabezado >= posicionNaturalListaPrecios;
  const seccionPrecios = document.getElementById('lista-precios');

  document.documentElement.style.setProperty('--altura-encabezado', `${altoEncabezado}px`);
  document.documentElement.style.setProperty('--lista-precios-izquierda', `${izquierda - expandirEncabezado}px`);
  document.documentElement.style.setProperty('--lista-precios-ancho', `${ancho + (expandirEncabezado * 2)}px`);
  document.documentElement.style.setProperty('--alto-encabezado-lista', `${encabezadoLista.offsetHeight}px`);

  encabezadoLista.classList.toggle('esta-fijo', debeFijarse);
  espaciadorListaPrecios.classList.toggle('activo', debeFijarse);
  // Conservar el espaciador evita saltos al salir de Precios y volver a entrar.
  const fueraDeLista = debeFijarse && seccionPrecios
    && seccionPrecios.getBoundingClientRect().bottom <= altoEncabezado + encabezadoLista.offsetHeight;
  encabezadoLista.classList.toggle('fuera-de-lista', Boolean(fueraDeLista));
  actualizarEncabezadoTablaPrecios();
}

function mostrarInicioListaPrecios() {
  cancelAnimationFrame(reubicacionCotizacionPendiente);
  cancelAnimationFrame(reubicacionListaPreciosPendiente);
  reubicacionListaPreciosPendiente = requestAnimationFrame(() => {
    const tabla = document.querySelector('.tabla-precios-web table');
    const encabezado = document.querySelector('.encabezado');
    const encabezadoLista = document.querySelector('.encabezado-lista-precios');
    if (!tabla || !encabezado || !encabezadoLista) return;

    actualizarEncabezadoListaPrecios();
    // Los resultados deben comenzar debajo de los controles y de sus titulos.
    const altoEncabezado = encabezado.getBoundingClientRect().height;
    const altoControles = encabezadoLista.getBoundingClientRect().height;
    const inicioTabla = tabla.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: Math.max(0, inicioTabla - altoEncabezado - altoControles),
      behavior: 'instant',
    });
    actualizarEncabezadoListaPrecios();
  });
}

function mostrarInicioCotizacion() {
  cancelAnimationFrame(reubicacionCotizacionPendiente);
  cancelAnimationFrame(reubicacionListaPreciosPendiente);
  reubicacionCotizacionPendiente = requestAnimationFrame(() => {
    const seccion = document.getElementById('cotiza-tu-pedido');
    const encabezado = document.querySelector('.encabezado');
    if (!seccion || !encabezado) return;

    const alinear = () => {
      actualizarEncabezadoListaPrecios();
      const margen = encabezado.getBoundingClientRect().height + 12;
      window.scrollTo({
        top: Math.max(0, seccion.getBoundingClientRect().top + window.scrollY - margen),
        behavior: 'instant',
      });
      actualizarEncabezadoListaPrecios();
    };
    // Al fijarse los encabezados, su espaciador puede cambiar el inicio de la seccion.
    alinear();
    alinear();
  });
}

function prepararEnlacesCotizacion() {
  document.querySelectorAll('a[href="#cotiza-tu-pedido"]').forEach((enlace) => {
    enlace.addEventListener('click', (evento) => {
      if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      if (window.location.hash !== '#cotiza-tu-pedido') {
        window.history.pushState(null, '', '#cotiza-tu-pedido');
      }
      mostrarInicioCotizacion();
    });
  });
}

function prepararEnlacesListaPrecios() {
  document.querySelectorAll('a[href="#lista-precios"]').forEach((enlace) => {
    enlace.addEventListener('click', (evento) => {
      if (evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      if (window.location.hash !== '#lista-precios') {
        window.history.pushState(null, '', '#lista-precios');
      }
      mostrarInicioListaPrecios();
    });
  });
}

function prepararScrollHorizontalTablaPrecios() {
  const contenedor = document.querySelector('.tabla-precios-web');
  if (!contenedor || contenedor.dataset.sincronizaTitulos === 'true') return;

  contenedor.dataset.sincronizaTitulos = 'true';
  contenedor.addEventListener('scroll', actualizarEncabezadoTablaPrecios, { passive: true });
}

function prepararEncabezadoTablaPrecios() {
  prepararScrollHorizontalTablaPrecios();
  const titulos = Array.from(document.querySelectorAll('.tabla-precios-web thead th'));
  if (!titulos.length) return;

  if (!encabezadoTablaPreciosFijo) {
    encabezadoTablaPreciosFijo = document.createElement('div');
    encabezadoTablaPreciosFijo.className = 'encabezado-tabla-precios-fijo';
    document.body.appendChild(encabezadoTablaPreciosFijo);
  }

  encabezadoTablaPreciosFijo.innerHTML = titulos
    .map((titulo) => `<span>${titulo.innerHTML}</span>`)
    .join('');
  actualizarEncabezadoTablaPrecios();
}

function actualizarEncabezadoTablaPrecios() {
  const tabla = document.querySelector('.tabla-precios-web table');
  const filaTitulos = document.querySelector('.tabla-precios-web thead tr');
  const encabezadoLista = document.querySelector('.encabezado-lista-precios');
  if (!tabla || !filaTitulos || !encabezadoTablaPreciosFijo || !encabezadoLista) return;

  const tablaRect = tabla.getBoundingClientRect();
  const titulosRect = filaTitulos.getBoundingClientRect();
  const columnas = Array.from(filaTitulos.children)
    .map((titulo) => `${titulo.getBoundingClientRect().width}px`)
    .join(' ');
  const altoTitulos = titulosRect.height;
  const limiteSuperior = encabezadoLista.getBoundingClientRect().bottom;
  const debeFijarse = !encabezadoLista.classList.contains('fuera-de-lista')
    && titulosRect.top <= limiteSuperior && tablaRect.bottom > limiteSuperior + altoTitulos;

  document.documentElement.style.setProperty('--tabla-precios-izquierda', `${tablaRect.left}px`);
  document.documentElement.style.setProperty('--tabla-precios-ancho', `${tablaRect.width}px`);
  document.documentElement.style.setProperty('--tabla-precios-columnas', columnas);
  encabezadoTablaPreciosFijo.classList.toggle('visible', debeFijarse);
}

async function obtenerDatosListaPrecios() {
  try {
    const respuesta = await fetch('data/precios.json?v=' + Date.now(), { cache: 'no-store' });
    if (!respuesta.ok) throw new Error('sin-publicacion');
    return await respuesta.json();
  } catch (error) {
    if (window.LISTA_PRECIOS_PUBLICADA) return window.LISTA_PRECIOS_PUBLICADA;
    throw error;
  }
}

async function cargarListaPrecios() {
  const estado = document.getElementById('estadoListaPrecios');
  const tabla = document.getElementById('tablaListaPreciosWeb');
  const buscador = document.getElementById('buscadorListaPrecios');
  const filtroCategoria = document.getElementById('filtroCategoriaListaPrecios');
  if (!estado || !tabla) return;

  try {
    const datos = await obtenerDatosListaPrecios();
    const articulos = Array.isArray(datos.articulos) ? datos.articulos : [];
    if (!articulos.length) throw new Error('sin-articulos');

    articulosListaPrecios = articulos.map(normalizarArticuloPublico);
    let relacionadosExactosActivos = [];
    let relacionadosIncluyeActivos = [];

    function renderizarLista() {
      const busqueda = normalizarBusqueda(buscador?.value || '');
      const categoria = filtroCategoria?.value || 'Todas';
      const tieneRelacionExacta = relacionadosExactosActivos.length > 0;
      const tieneRelacionIncluye = relacionadosIncluyeActivos.length > 0;
      const tieneRelacionDefinida = tieneRelacionExacta || tieneRelacionIncluye;
      const articulosVisibles = articulosListaPrecios.filter((articulo) => {
        const coincideExacto = coincideRelacionExactaArticulo(articulo, relacionadosExactosActivos);
        const coincideIncluye = coincideRelacionIncluyeArticulo(articulo, relacionadosIncluyeActivos);
        const coincideBusqueda = tieneRelacionDefinida ? true : (!busqueda || articulo.textoBusqueda.includes(busqueda));
        const coincideCategoria = tieneRelacionDefinida || categoria === 'Todas' || articulo.categoria === categoria;
        return coincideExacto && coincideIncluye && coincideBusqueda && coincideCategoria;
      });

      const total = articulosListaPrecios.length;
      const visibles = articulosVisibles.length;
      const fecha = datos.actualizado || '-';
      const detalleCategoria = categoria === 'Todas' ? '' : ` - ${categoria}`;
      estado.textContent = (relacionadosExactosActivos.length || relacionadosIncluyeActivos.length || busqueda || categoria !== 'Todas')
        ? `Actualizada: ${fecha} - ${visibles} de ${total} articulos encontrados${detalleCategoria}`
        : `Actualizada: ${fecha} - ${total} articulos publicados`;

      tabla.innerHTML = articulosVisibles.length
        ? articulosVisibles.map(filaArticulo).join('')
        : '<tr><td colspan="6">No se encontraron productos para esa busqueda.</td></tr>';
    }

    document.addEventListener('gb:filtrar-relacionados', (evento) => {
      relacionadosExactosActivos = normalizarRelacionadosExactos(evento.detail?.relacionadosExactos);
      relacionadosIncluyeActivos = normalizarRelacionadosIncluye(evento.detail?.relacionadosIncluye);
      if (buscador) buscador.value = (relacionadosExactosActivos.length || relacionadosIncluyeActivos.length) ? '' : (evento.detail?.busqueda || '');
      if (filtroCategoria) filtroCategoria.value = 'Todas';
      renderizarLista();
      prepararEncabezadoTablaPrecios();
    });
    buscador?.addEventListener('input', () => {
      relacionadosExactosActivos = [];
      relacionadosIncluyeActivos = [];
      renderizarLista();
      prepararEncabezadoTablaPrecios();
      mostrarInicioListaPrecios();
    });
    filtroCategoria?.addEventListener('change', () => {
      renderizarLista();
      prepararEncabezadoTablaPrecios();
      mostrarInicioListaPrecios();
    });
    tabla.addEventListener('click', (evento) => {
      const boton = evento.target.closest('.boton-consultar');
      if (!boton) return;
      const articulo = articulosListaPrecios[Number(boton.dataset.indice)];
      if (!articulo) return;
      window.open(urlWhatsApp(mensajeProducto(articulo)), '_blank', 'noopener');
    });

    renderizarLista();
    prepararEncabezadoTablaPrecios();
    if (window.location.hash === '#lista-precios') mostrarInicioListaPrecios();
  } catch (error) {
    estado.textContent = 'Lista pendiente de publicacion.';
    tabla.innerHTML = '<tr><td colspan="6">Todavia no hay precios publicados en la web.</td></tr>';
  } finally {
    if (window.location.hash === '#cotiza-tu-pedido') mostrarInicioCotizacion();
  }
}

const CANTIDADES_COTIZACION = [1000, 2000, 3000, 4000, 5000, 10000, 15000, 20000, 30000, 40000, 50000];

function ejeCantidadCotizacion(tipo) {
  const ejes = {
    camiseta: 'medidaLargo',
    'troquel ovalo': 'medidaAncho',
    'lateral comun': 'medidaAncho',
    'lateral con solapa adhesiva': 'medidaAncho',
  };
  return ejes[normalizarBusqueda(tipo).replace(/\s+/g, ' ')] || null;
}

function centimetrosCotizacion(valor) {
  const coincidencia = String(valor || '').trim().match(/^(\d+(?:[.,]\d+)?|[.,]\d+)\s*(?:cm)?$/i);
  if (!coincidencia) return null;
  const numero = Number(coincidencia[1].replace(',', '.'));
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

function cantidadesPermitidasCotizacion(tipo, ancho, largo) {
  const eje = ejeCantidadCotizacion(tipo);
  if (!eje) return [];
  const centimetros = centimetrosCotizacion(eje === 'medidaLargo' ? largo : ancho);
  if (centimetros === null) return [];
  // Mil metros son 100.000 cm; el minimo se redondea hacia arriba a miles.
  const minimo = Math.ceil(100 / centimetros) * 1000;
  return CANTIDADES_COTIZACION.filter(cantidad => cantidad >= minimo);
}

function actualizarCantidadCotizacion(formulario) {
  const tipo = formulario.elements.tipoProducto;
  const selector = formulario.querySelector('#cantidadCotizacion');
  const libre = formulario.querySelector('#cantidadLibreCotizacion');
  const etiqueta = formulario.querySelector('[data-etiqueta-cantidad]');
  if (!tipo || !selector || !libre || !etiqueta) return;

  const eje = ejeCantidadCotizacion(tipo.value);
  const manual = Boolean(tipo.value) && !eje;
  selector.hidden = manual;
  selector.name = manual ? '' : 'cantidad';
  libre.hidden = !manual;
  libre.disabled = !manual;
  libre.name = manual ? 'cantidad' : '';
  etiqueta.htmlFor = manual ? libre.id : selector.id;
  formulario.elements.medidaAncho.setCustomValidity('');
  formulario.elements.medidaLargo.setCustomValidity('');
  selector.setCustomValidity('');
  if (manual) {
    selector.disabled = true;
    return;
  }

  const opciones = cantidadesPermitidasCotizacion(tipo.value,
    formulario.elements.medidaAncho.value, formulario.elements.medidaLargo.value);
  const anterior = Number(selector.value);
  const pendiente = !tipo.value ? 'Elegir modelo'
    : centimetrosCotizacion(formulario.elements[eje]?.value) === null
      ? (eje === 'medidaLargo' ? 'Indicar largo (cm)' : 'Indicar ancho (cm)')
      : 'Supera 50.000 unidades';
  selector.replaceChildren(...(opciones.length
    ? [new Option('-', ''), ...opciones.map(cantidad => new Option(formatearCantidadMiles(cantidad), String(cantidad)))]
    : [new Option(pendiente, '')]));
  selector.disabled = opciones.length === 0;
  if (opciones.length) selector.value = opciones.includes(anterior) ? String(anterior) : '';
}

function prepararCantidadCotizacion(formulario) {
  for (const nombre of ['tipoProducto', 'medidaAncho', 'medidaLargo']) {
    for (const evento of ['input', 'change']) {
      formulario.elements[nombre]?.addEventListener(evento, () => actualizarCantidadCotizacion(formulario));
    }
  }
  formulario.querySelector('#cantidadCotizacion')?.addEventListener('change', evento => {
    evento.currentTarget.setCustomValidity('');
  });
  formulario.addEventListener('reset', () => setTimeout(() => actualizarCantidadCotizacion(formulario), 0));
  actualizarCantidadCotizacion(formulario);
}

function validarCantidadCotizacion(formulario) {
  const tipo = formulario.elements.tipoProducto.value;
  const eje = ejeCantidadCotizacion(tipo);
  if (eje) {
    const medida = formulario.elements[eje];
    const nombre = eje === 'medidaLargo' ? 'largo' : 'ancho';
    const opciones = cantidadesPermitidasCotizacion(tipo,
      formulario.elements.medidaAncho.value, formulario.elements.medidaLargo.value);
    const cantidad = formulario.elements.cantidad;
    medida.setCustomValidity('');
    cantidad.setCustomValidity('');
    if (centimetrosCotizacion(medida.value) === null) {
      medida.setCustomValidity('Ingresa el ' + nombre + ' en centimetros para calcular la cantidad minima.');
    } else if (!opciones.length) {
      medida.setCustomValidity('Con esta medida, el minimo supera 50.000 bolsas. Revisa el ' + nombre + '.');
    } else if (!opciones.includes(Number(cantidad.value))) {
      cantidad.setCustomValidity('Elegi una de las cantidades disponibles para esta medida.');
    }
  }
  return formulario.reportValidity();
}

function camposCotizacionDesdeFormulario(formulario) {
  sincronizarMedidaCotizacion(formulario);
  normalizarCamposCotizacion(formulario);
  const datos = new FormData(formulario);
  const material = String(datos.get('material') || '').trim();
  const impresion = String(datos.get('impresion') || '').trim();
  const colorMaterialSeleccionado = String(datos.get('colorMaterial') || '').trim();
  const otroColorMaterial = String(datos.get('otroColorMaterial') || '').trim();
  const colorMaterial = colorMaterialSeleccionado === 'Otro'
    ? (otroColorMaterial || 'Otro')
    : colorMaterialSeleccionado;
  const campos = [
    ['Nombre del cliente', datos.get('nombreCliente')],
    ['Zona', datos.get('zonaEntrega')],
    ['Tipo de bolsa', datos.get('tipoProducto')],
    ['Medida (ancho, largo y espesor)', datos.get('medida')],
    ['Cantidad', formatearCantidadMiles(datos.get('cantidad'))],
    ['Material', material],
  ];
  campos.push(['Color material', colorMaterial]);
  campos.push(['Impresion', impresion]);
  if (impresion === 'Si') {
    campos.push(['Cantidad de colores', datos.get('cantidadColoresImpresion')]);
    campos.push(['Lado de impresion', datos.get('carasImpresion')]);
  }
  campos.push(['Observaciones', datos.get('observaciones')]);
  return campos;
}

function formatearCantidadMiles(valor) {
  const digitos = String(valor || '').replace(/\D/g, '');
  return digitos.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function capitalizarPrimerLetra(valor) {
  return String(valor || '').replace(/^(\s*)(\S)/, (_, espacios, letra) => espacios + letra.toUpperCase());
}

function normalizarCamposCotizacion(formulario) {
  const cantidad = formulario.elements.cantidad;
  if (cantidad?.tagName === 'INPUT') cantidad.value = formatearCantidadMiles(cantidad.value);

  const nombreCliente = formulario.elements.nombreCliente;
  if (nombreCliente) nombreCliente.value = capitalizarPrimerLetra(nombreCliente.value);
}

function prepararFormatoCamposCotizacion(formulario) {
  const cantidad = formulario.querySelector('#cantidadLibreCotizacion');
  if (cantidad) {
    cantidad.addEventListener('input', () => {
      const formateado = formatearCantidadMiles(cantidad.value);
      if (cantidad.value !== formateado) cantidad.value = formateado;
    });
  }

  const nombreCliente = formulario.elements.nombreCliente;
  if (nombreCliente) {
    nombreCliente.addEventListener('input', () => {
      const formateado = capitalizarPrimerLetra(nombreCliente.value);
      if (nombreCliente.value !== formateado) nombreCliente.value = formateado;
    });
  }
}

const partesMedidaCotizacion = [
  ['ancho', 'medidaAncho'],
  ['largo', 'medidaLargo'],
  ['espesor', 'medidaEspesor'],
];

function sincronizarMedidaCotizacion(formulario) {
  const medida = formulario.elements.medida;
  if (!medida) return;

  const partes = partesMedidaCotizacion.map(([etiqueta, nombre]) => {
    const campo = formulario.elements[nombre];
    return {
      etiqueta,
      campo,
      valor: String(campo?.value || '').trim(),
      segmento: campo?.closest('.medida-segmento'),
    };
  });
  medida.value = partes
    .filter((parte) => parte.valor)
    .map((parte) => `${parte.etiqueta} ${parte.valor}`)
    .join(', ');

  const hayAlgunDato = partes.some((parte) => parte.valor);
  const indicePendiente = hayAlgunDato ? partes.findIndex((parte) => !parte.valor) : -1;
  partes.forEach((parte, indice) => {
    if (!parte.segmento) return;
    parte.segmento.classList.toggle('completo', Boolean(parte.valor));
    parte.segmento.classList.toggle('esta-pendiente', indice === indicePendiente);
  });
}

function prepararMedidaCotizacion(formulario) {
  partesMedidaCotizacion.forEach(([, nombre]) => {
    formulario.elements[nombre]?.addEventListener('input', () => sincronizarMedidaCotizacion(formulario));
  });
  sincronizarMedidaCotizacion(formulario);
}

function mensajeCotizacionWhatsapp(campos) {
  const lineas = campos
    .map(([etiqueta, valor]) => [etiqueta, String(valor || '').trim()])
    .filter(([, valor]) => valor)
    .map(([etiqueta, valor]) => `${etiqueta}: ${valor}`);
  return [
    'Hola Embalajes GB, quiero solicitar una cotizacion.',
    ...lineas,
  ].join('\n');
}

function actualizarCamposCondicionalesCotizacion(formulario) {
  const colorMaterial = formulario.elements.colorMaterial?.value || '';
  const campoOtroColorMaterial = document.getElementById('campoOtroColorMaterialCotizacion');
  const otroColorMaterial = formulario.elements.otroColorMaterial;
  const mostrarOtroColor = colorMaterial === 'Otro';
  if (campoOtroColorMaterial) campoOtroColorMaterial.hidden = !mostrarOtroColor;
  if (otroColorMaterial) {
    otroColorMaterial.disabled = !mostrarOtroColor;
    if (!mostrarOtroColor) otroColorMaterial.value = '';
  }

  const conImpresion = formulario.elements.impresion?.value === 'Si';
  document.querySelectorAll('.campo-impresion-cotizacion').forEach((campo) => {
    campo.hidden = !conImpresion;
    campo.querySelectorAll('input, select, textarea').forEach((control) => {
      control.disabled = !conImpresion;
    });
  });
}

function abrirEmailCotizacion(mensaje) {
  const asunto = encodeURIComponent('Solicitud de cotizacion desde la web');
  const cuerpo = encodeURIComponent(mensaje);
  window.location.href = `mailto:Embalajesgb@gmail.com?subject=${asunto}&body=${cuerpo}`;
}

function prepararFormularioCotizacion() {
  const formulario = document.getElementById('formularioCotizacionWhatsapp');
  if (!formulario) return;

  prepararCantidadCotizacion(formulario);
  prepararFormatoCamposCotizacion(formulario);
  prepararMedidaCotizacion(formulario);
  actualizarCamposCondicionalesCotizacion(formulario);
  formulario.elements.material?.addEventListener('change', () => actualizarCamposCondicionalesCotizacion(formulario));
  formulario.elements.colorMaterial?.addEventListener('change', () => actualizarCamposCondicionalesCotizacion(formulario));
  formulario.elements.impresion?.addEventListener('change', () => actualizarCamposCondicionalesCotizacion(formulario));

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault();
    if (!validarCantidadCotizacion(formulario)) return;
    const mensaje = mensajeCotizacionWhatsapp(camposCotizacionDesdeFormulario(formulario));
    window.open(urlWhatsApp(mensaje), '_blank', 'noopener');
  });

  document.getElementById('enviarCotizacionEmail')?.addEventListener('click', () => {
    if (!validarCantidadCotizacion(formulario)) return;
    const mensaje = mensajeCotizacionWhatsapp(camposCotizacionDesdeFormulario(formulario));
    abrirEmailCotizacion(mensaje);
  });
}

function prepararVistaSoloCotizacion() {
  document.title = 'Solicitud de cotizacion | Embalajes GB';
  const titulo = document.querySelector('#cotiza-tu-pedido .titulo-seccion h2');
  if (titulo) {
    const tituloSolicitud = document.createElement('h1');
    tituloSolicitud.textContent = 'Solicitud de cotizacion';
    titulo.replaceWith(tituloSolicitud);
  }
  document.querySelector('.marca')?.setAttribute('href', '#cotiza-tu-pedido');
  prepararEnlacesCotizacion();
  window.addEventListener('resize', actualizarAlturaEncabezado);
  window.addEventListener('load', actualizarAlturaEncabezado);
}

actualizarAlturaEncabezado();
prepararFormularioCotizacion();
if (VISTA_SOLO_COTIZACION) {
  prepararVistaSoloCotizacion();
} else {
  prepararEncabezadoListaPrecios();
  prepararEncabezadoTablaPrecios();
  prepararEnlacesListaPrecios();
  prepararEnlacesCotizacion();
  renderizarProductosDestacados();
  window.addEventListener('scroll', actualizarEncabezadoListaPrecios, { passive: true });
  window.addEventListener('resize', () => {
    prepararEncabezadoListaPrecios();
    prepararEncabezadoTablaPrecios();
  });
  window.addEventListener('load', () => {
    prepararEncabezadoListaPrecios();
    prepararEncabezadoTablaPrecios();
    if (window.location.hash === '#lista-precios') mostrarInicioListaPrecios();
    if (window.location.hash === '#cotiza-tu-pedido') mostrarInicioCotizacion();
  });
  window.addEventListener('hashchange', () => {
    if (window.location.hash === '#lista-precios') mostrarInicioListaPrecios();
    if (window.location.hash === '#cotiza-tu-pedido') mostrarInicioCotizacion();
  });
  cargarListaPrecios();
}












