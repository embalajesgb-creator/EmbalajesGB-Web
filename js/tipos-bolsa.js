(() => {
  const campo = document.querySelector('[name="tipoProducto"]');
  const campoOtro = document.getElementById('campoOtroTipoProducto');
  const otro = campoOtro?.querySelector('input');
  const figura = campo?.parentElement.querySelector('.tipo-bolsa-vista-previa');
  const foto = figura?.querySelector('img');
  if (!campo || campo.tagName !== 'SELECT' || !otro || !foto) return;
  const material = campo.form?.elements.material;
  const opcionesMaterial = material ? [...material.options] : [];
  const tipos = Array.isArray(window.TIPOS_BOLSA_WEB)
    ? window.TIPOS_BOLSA_WEB.filter(t => t.activo)
    : [...campo.options].filter(o => o.value && o.value !== 'Otro').map(o => ({ nombre: o.value }));
  const valorInicial = campo.value;
  campo.replaceChildren(
    new Option('Elegir tipo de bolsa', ''),
    ...tipos.map(t => new Option(t.nombre, t.nombre)),
    new Option('Otro', 'Otro')
  );
  campo.value = [...campo.options].some(o => o.value === valorInicial) ? valorInicial : '';
  function actualizar() {
    const esOtro = campo.value === 'Otro';
    campoOtro.hidden = !esOtro;
    otro.disabled = !esOtro;
    const tipo = tipos.find(t => t.nombre === campo.value);
    foto.hidden = !tipo?.imagen;
    if (tipo?.imagen) { foto.src = tipo.imagen; foto.alt = tipo.nombre; }
    else { foto.removeAttribute('src'); foto.alt = ''; }
    if (material) {
      const anterior = material.value;
      const esCamiseta = campo.value.trim().toLocaleLowerCase() === 'camiseta';
      const permitidas = opcionesMaterial.filter(o => !esCamiseta || o.value === 'BD' || o.value === 'AD');
      material.replaceChildren(...permitidas);
      material.value = permitidas.some(o => o.value === anterior) ? anterior : (permitidas[0]?.value || '');
      if (material.value !== anterior) material.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  campo.addEventListener('input', actualizar);
  campo.addEventListener('change', actualizar);
  // WhatsApp y email leen el mismo FormData del formulario.
  campo.form?.addEventListener('formdata', event => {
    if (campo.value === 'Otro') event.formData.set('tipoProducto', otro.value.trim() || 'Otro');
  });
  campo.form?.addEventListener('reset', () => setTimeout(actualizar, 0));
  actualizar();
})();
