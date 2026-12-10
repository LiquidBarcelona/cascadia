# Spec funcional MVP: gestión de tareas colaborativa

Dec 10, 2026 · @Marc

## Objetivo y alcance

El MVP permite a un equipo organizar las tareas de varios proyectos en tableros visuales y trabajar sobre ellas de forma colaborativa. Cada proyecto tiene su propio tablero, con columnas que el equipo define según su forma de trabajar.

El MVP debe cubrir tres necesidades:

- Ver de un vistazo en qué estado está cada tarea de un proyecto.
- Saber quién es responsable de cada tarea y cuándo vence.
- Comunicarse sobre una tarea dentro de la propia herramienta, sin depender de canales externos.

Este documento describe qué debe hacer el producto. Las decisiones de arquitectura, modelo de datos e implementación corresponden al equipo técnico.

## Usuarios y roles

Cualquier persona con cuenta puede crear un espacio de trabajo e invitar a otras. Dentro de cada espacio y de cada tablero existen estos roles:

| Rol | Qué puede hacer |
| --- | --- |
| Administrador del espacio | Gestiona miembros del espacio, crea y archiva tableros, cambia permisos. |
| Administrador del tablero | Configura el tablero (columnas, etiquetas, miembros) y todo lo que puede hacer un miembro. |
| Miembro | Crea, edita, mueve y comenta tarjetas; se asigna o asigna tareas. |
| Observador | Ve el tablero y comenta, pero no modifica tarjetas ni columnas. |

Una misma persona puede tener roles distintos en tableros distintos.

## Conceptos

El producto se organiza en cuatro niveles, de mayor a menor:

1. **Espacio de trabajo:** agrupa a un equipo u organización, sus miembros y sus tableros.
2. **Tablero:** representa un proyecto. Cada espacio puede tener varios tableros.
3. **Columna:** representa una fase o categoría dentro del tablero. Cada tablero define sus propias columnas.
4. **Tarjeta:** representa una tarea concreta. Siempre pertenece a una columna.

La clave del modelo es que **cada tablero es configurable de forma independiente**. Un tablero puede usar "Pendiente / En curso / Hecho", otro "Ideas / Redacción / Revisión / Publicado" y otro una columna por cliente o por semana. Cambiar las columnas de un tablero no afecta a los demás.

## Funcionalidades

### Espacios de trabajo

- Crear un espacio, darle nombre y descripción.
- Invitar personas por correo y asignarles rol.
- Ver el listado de tableros del espacio y marcar favoritos.

### Tableros configurables

- Crear un tablero vacío o a partir de otro existente (copiando su estructura de columnas).
- Añadir, renombrar, reordenar y archivar columnas. No hay un número fijo de columnas.
- Definir las etiquetas de color propias del tablero.
- Archivar y restaurar un tablero.

### Tarjetas

- Crear una tarjeta con título en cualquier columna.
- Mover tarjetas entre columnas arrastrándolas, y reordenarlas dentro de una columna.
- Cada tarjeta puede tener: descripción, uno o varios responsables, fecha de vencimiento, etiquetas, checklist con progreso y archivos adjuntos.
- Archivar y restaurar tarjetas.
- Buscar tarjetas por texto y filtrar el tablero por responsable, etiqueta o vencimiento.

### Colaboración

- Comentarios en cada tarjeta, con menciones a otros miembros mediante @.
- Cambios visibles para todos los miembros sin recargar la página.
- Opción de seguir una tarjeta o un tablero para recibir avisos de sus cambios.

### Notificaciones

Un usuario recibe aviso dentro de la aplicación cuando:

- Le asignan una tarjeta.
- Le mencionan en un comentario.
- Una tarjeta que tiene asignada o sigue cambia de columna, recibe un comentario o está a punto de vencer.

El aviso por correo es deseable pero puede quedar como configurable por usuario.

### Vista "Mis tareas"

Una vista personal que reúne todas las tarjetas asignadas al usuario en todos los tableros, ordenadas por vencimiento.

### Historial de actividad

Cada tarjeta y cada tablero registran quién hizo cada cambio y cuándo (creación, movimientos, asignaciones, ediciones, comentarios).

## Permisos y visibilidad

- Un tablero puede ser **privado** (solo sus miembros) o **del espacio** (visible para todos los miembros del espacio).
- Solo los miembros de un tablero pueden modificarlo, según su rol.
- Una persona que sale de un espacio pierde acceso a todos sus tableros, pero sus comentarios y su historial se conservan.
- Archivar no borra: los tableros, columnas y tarjetas archivados se pueden restaurar. El borrado definitivo queda reservado a administradores.

## Fuera de alcance del MVP

- Vistas alternativas al tablero (calendario, cronograma, tabla).
- Automatizaciones y reglas.
- Integraciones con herramientas externas.
- Informes y métricas avanzadas.
- Campos personalizados en tarjetas.
- Plantillas públicas de tableros.
- Facturación y planes de pago.
- Uso sin conexión y apps móviles nativas (basta con que la web sea usable en móvil).

## Criterios de aceptación

El MVP se considera completo cuando un equipo puede recorrer este flujo sin ayuda:

- [ ] Un usuario crea un espacio e invita a dos compañeros.
- [ ] Crea dos tableros con columnas distintas entre sí.
- [ ] Crea tarjetas, las asigna, les pone fecha, etiquetas y checklist.
- [ ] Otro miembro mueve una tarjeta y el resto ve el cambio sin recargar.
- [ ] Un miembro menciona a otro en un comentario y este recibe el aviso.
- [ ] Cada usuario ve sus tareas de ambos tableros en "Mis tareas".
- [ ] Un observador puede ver y comentar, pero no mover ni editar tarjetas.
- [ ] El historial de una tarjeta muestra quién hizo cada cambio.

## Preguntas abiertas

- ¿El MVP es para un único equipo interno o varias organizaciones podrán darse de alta por su cuenta?
- ¿Hace falta limitar el número de columnas o tarjetas por tablero?
- ¿Los avisos por correo entran en el MVP o se dejan para después?
- ¿Qué tamaño máximo y tipos de archivo se admiten en los adjuntos?
- ¿Se necesita algún tipo de exportación de datos desde el primer día?
