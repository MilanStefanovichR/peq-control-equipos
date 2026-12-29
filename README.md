# Control de Equipos PEQ

Aplicación web estática construida con HTML5, CSS3 y JavaScript vanilla. Utiliza Supabase como persistencia compartida y puede desplegarse en Vercel.

## Estructura

- `index.html`: estructura de la interfaz y orden de carga de scripts.
- `css/styles.css`: estilos y diseño responsive.
- `js/app.js`: interacción de la interfaz, formularios, filtros, inventario y exportación.
- `js/storage.js`: capa de persistencia y sincronización Realtime con Supabase.
- `js/hht.js`: catálogo de HHT.
- `js/celulares.js`: catálogo de celulares/puestos por compañía y terminal.
- `js/carrusel.js`: catálogo de carruseles.
- `listado_funcionarios.js`: listado local de funcionarios (revisar si sigue siendo necesario; el autocompletado actual consulta la tabla `funcionarios`).

## Desarrollo local

Servir la carpeta con un servidor HTTP local. No abrir `index.html` directamente con `file://`, ya que algunas funciones del navegador y las conexiones pueden comportarse de forma distinta.

## Seguridad y despliegue

La clave `sb_publishable_...` incluida en `js/storage.js` es una clave pública de cliente; no equivale a una `service_role` y puede estar expuesta en el navegador. La protección real debe implementarse con políticas RLS en Supabase. No se modificaron tablas, datos ni políticas de producción durante esta refactorización.

Antes de desplegar, verificar en Supabase:

1. RLS habilitado en `equipos`, `equipos_history` y `funcionarios`.
2. Políticas explícitas para las operaciones necesarias (`SELECT`, `INSERT`, `UPDATE`, `DELETE`).
3. Que las reglas de acceso anónimo/autenticado correspondan al modelo de uso de la aplicación.
4. Que `equipos_history.equipo_id` tenga la relación y política esperadas.

## Cambios técnicos de esta revisión

- Corrección del cálculo del turno `TARDE` para cubrir 14:00–21:59, de acuerdo con el comentario existente.
- Los controles HHT/celular ocultos ahora también se deshabilitan, evitando que controles no visibles participen en la validación nativa del formulario.
- El guardado restaura el botón mediante `finally`, incluso cuando Supabase devuelve un error.
- La tabla utiliza delegación de eventos en lugar de manejadores JavaScript inline.
- Se agrupan eventos Realtime cercanos y se evita ejecutar varias lecturas simultáneas idénticas.
- Se difiere la revocación del objeto URL de la exportación CSV para no interrumpir la descarga.
- Se eliminó un estilo inline del HTML.

## Limitaciones conocidas / tareas pendientes

- No se puede confirmar la seguridad efectiva de RLS sin inspeccionar las políticas del proyecto Supabase.
- Las escrituras en `equipos` y `equipos_history` son dos operaciones independientes; para garantizar atomicidad, conviene migrarlas a una función PostgreSQL/RPC transaccional.
- La aplicación no implementa autenticación propia en el código inspeccionado. El acceso efectivo depende de las políticas RLS y de la configuración del proyecto.
- No se ejecutaron pruebas E2E en navegador ni pruebas contra la base de datos real; solo se verificó la sintaxis JavaScript.
