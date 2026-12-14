# Spec: conectar agentes de IA a Cascadia (servidor MCP)

Dec 14, 2026 · @Marc

## Objetivo

Una persona conecta su agente de IA (Claude, ChatGPT, Cursor, VS Code…) a Cascadia y le pide cosas en lenguaje natural. El agente trabaja **como esa persona**: ve lo que ella ve, puede hacer lo que su rol le permite y todo queda en el historial a su nombre.

Ejemplos de lo que tiene que resolver bien:

- "¿Qué es lo más prioritario para mí hoy?"
- "Mueve la tarjeta del formulario de contacto a Hecho."
- "Crea una tarea en Rediseño web, asígnala a Xavi y dile que revise los textos de la home antes del viernes."
- "¿Qué hizo el equipo ayer en Soporte?"
- "Comenta en la tarjeta del login que ya está desplegado y menciona a Ana."

Conectarse tiene que ser tan sencillo como pegar una URL e iniciar sesión. No hay que tocar ficheros ni copiar claves si el agente no lo exige.

La integración es un **servidor MCP** (Model Context Protocol), el estándar abierto con el que los agentes se conectan a herramientas externas. Vive dentro de la propia aplicación, en `{APP_URL}/mcp`.

## Cómo se conecta una persona

### Página "Agentes de IA"

Una página nueva de la cuenta (`/settings/agents`), enlazada desde el menú de usuario. Tiene tres partes.

**1. Conectar.** Arriba, la URL del servidor con un botón de copiar, y una pestaña por agente con los pasos justos:

| Agente | Lo que ve la persona |
| --- | --- |
| Claude (web, escritorio, móvil) | Botón "Añadir a Claude" que abre Claude con el conector ya rellenado (`https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Cascadia&connectorUrl=<url>`). Nota para planes Team y Enterprise: lo añade el propietario de la organización y cada persona pulsa "Conectar". |
| ChatGPT | Pasos: Plugins → + → "Add custom MCP server" → pegar la URL. Nota: hoy solo planes Business, Enterprise y Edu. |
| Claude Code | Comando para copiar: `claude mcp add --transport http cascadia <url>` y después `/mcp` para iniciar sesión. |
| Cursor | Botón "Añadir a Cursor" (`cursor://anysphere.cursor-deeplink/mcp/install?name=cascadia&config=<base64 de {"url":"<url>"}>`). |
| VS Code | Botón "Añadir a VS Code" (`vscode:mcp/install?<JSON codificado con name, type "http" y url>`). |
| Otros (Codex, Gemini CLI…) | La URL, y si el agente no sabe iniciar sesión, un token personal (ver abajo). |

Debajo, una sección corta de problemas frecuentes: "no me aparece la pantalla de autorización", "el agente dice que no tiene permiso", "quiero quitar el acceso".

**2. Agentes conectados.** Cada conexión autorizada en una fila: nombre y logo del agente, permiso (solo lectura o lectura y escritura), espacios a los que accede, cuándo se conectó y cuándo se usó por última vez, y un botón "Desconectar" que corta el acceso al instante.

**3. Tokens personales.** Para agentes que no saben iniciar sesión (scripts, CI, algunas CLI). La persona crea un token con un nombre, un permiso y los espacios a los que accede. El token se muestra **una sola vez**, con el comando de Claude Code ya preparado (`--header "Authorization: Bearer <token>"`). Aparece en la lista con su último uso y se puede revocar. ChatGPT no admite tokens: solo funciona con la conexión normal.

Quien abre la URL del servidor en el navegador llega a esta página en lugar de ver un error.

### Pantalla de autorización

Cuando el agente se conecta por primera vez, abre una página de Cascadia (si la persona no ha iniciado sesión, primero el login). La página muestra:

- Qué agente pide acceso: su nombre, su logo si lo tiene, y **el dominio al que volverá** (por ejemplo `claude.ai`). Si ese dominio es `localhost`, un aviso: "Esta aplicación se ejecuta en tu ordenador. Autorízala solo si la has iniciado tú."
- El permiso: **Lectura y escritura** (por defecto) o **Solo lectura**.
- Los espacios de trabajo: todos marcados por defecto, con la opción "También los que cree o a los que me inviten en el futuro". La persona puede desmarcar los que quiera.
- Botones "Permitir" y "Cancelar".

Autorizar crea una fila en "Agentes conectados". Si el mismo agente vuelve a pedir acceso, la nueva autorización sustituye a la anterior.

### Administradores del espacio

En la página de miembros del espacio, el administrador tiene un interruptor **"Permitir agentes de IA"** (activado por defecto). Si lo apaga, ningún agente ve ni toca ese espacio, aunque la persona lo hubiera autorizado. Al volver a encenderlo, las conexiones existentes recuperan el acceso.

## Qué puede hacer el agente

Las herramientas están pensadas por tareas, no una por pantalla. Son pocas y cada una resuelve una petición entera ("crea y asigna" es una sola llamada). No hay ninguna herramienta que borre datos: lo más fuerte que puede hacer un agente con tarjetas y columnas es archivar, y archivar se puede deshacer.

| Herramienta | Tipo | Qué hace |
| --- | --- | --- |
| `get_my_context` | lectura | Quién soy, fecha de hoy, mis espacios y tableros (favoritos y recientes primero) y el permiso de la conexión. Es lo primero que llama el agente. |
| `list_my_tasks` | lectura | Mis tarjetas asignadas en todos los tableros, **ordenadas por prioridad** y con el motivo de cada una (ver "Qué es prioritario"). Filtros: tablero, vencimiento. |
| `search` | lectura | Busca tarjetas y tableros por texto en título y descripción. Filtros: tablero, columna, responsable (nombre, email o "me"), etiqueta, vencimiento, archivadas. |
| `get_board` | lectura | Un tablero: columnas en orden con sus tarjetas, etiquetas y miembros, con los mismos filtros que el tablero en la web. |
| `get_card` | lectura | Una tarjeta entera: descripción, columna, responsables, etiquetas, vencimiento, checklist, adjuntos (nombre y enlace), comentarios recientes y actividad reciente. |
| `list_activity` | lectura | Qué ha pasado en un tablero o una tarjeta entre dos fechas, opcionalmente de una persona. |
| `list_notifications` | lectura | Mis avisos (por defecto los no leídos). |
| `create_card` | escritura | Crea una tarjeta en una columna (por defecto la primera) con título y, opcionalmente, descripción, responsables, etiquetas, vencimiento y checklist, todo en una llamada. |
| `update_card` | escritura | Cambia título, descripción o vencimiento, y añade o quita responsables y etiquetas. |
| `move_card` | escritura | Mueve una tarjeta a otra columna del mismo tablero, arriba o abajo. |
| `update_checklist` | escritura | Añade, marca, desmarca, renombra o quita elementos de la checklist de una tarjeta. |
| `add_comment` | escritura | Comenta en una tarjeta; las @menciones avisan como en la web. |
| `archive_card` | escritura | Archiva o restaura una tarjeta. |
| `add_attachment` | escritura | Adjunta un archivo a una tarjeta (ver "Adjuntos"). |
| `create_attachment_upload` | escritura | Prepara una dirección temporal de subida para archivos grandes, para agentes con terminal (ver "Adjuntos"). |
| `create_board` | escritura | Crea un tablero en un espacio, con nombre y visibilidad, y con columnas y etiquetas propias o copiando la estructura de otro tablero. Quien lo crea queda como administrador. |
| `update_board` | configuración | Cambia el nombre, la visibilidad (privado o del espacio) o el fondo de un tablero. |
| `update_columns` | configuración | Añade, renombra, reordena, archiva o restaura columnas. |
| `update_labels` | configuración | Crea etiquetas, y les cambia el nombre o el color. |
| `update_board_members` | configuración | Añade a un miembro del espacio al tablero con un rol, le cambia el rol o lo quita del tablero. |

Las herramientas de configuración piden ser administrador del tablero, igual que la página de configuración en la web. Crear un tablero pide ser miembro del espacio.

Fuera de esta primera versión: borrar etiquetas (en la web se borran para siempre y desaparecen de todas las tarjetas), archivar o borrar tableros, invitar personas al espacio, borrar nada, editar o borrar comentarios y marcar avisos como leídos.

### Adjuntos

Un agente no puede "arrastrar" un archivo: tiene que hacer llegar sus bytes al servidor. Cada agente lo hace de una forma, así que `add_attachment` acepta exactamente una de estas fuentes:

| Fuente | Para quién | Cómo |
| --- | --- | --- |
| `file` | ChatGPT | El archivo que la persona sube al chat. ChatGPT envía un enlace de descarga temporal (`download_url`, `file_id`, `mime_type`, `file_name`) y Cascadia lo descarga al momento. La herramienta lo declara con `_meta["openai/fileParams"]: ["file"]`. |
| `source_url` | Todos | Un enlace https público al archivo. Cascadia lo descarga. |
| `content_base64` | Todos | El contenido dentro de la llamada, solo para archivos pequeños (hasta 100 KB), por ejemplo un CSV o un texto que el agente ha generado. |
| `upload_id` | Agentes con terminal (Claude Code, Cursor, VS Code, Codex…) | Primero `create_attachment_upload` devuelve una dirección de subida temporal (válida 20 minutos, de un solo uso, ligada a la persona y a la tarjeta) con el comando `curl` ya preparado. El agente sube el archivo y después llama a `add_attachment` con el `upload_id`. |

Se aplican las mismas reglas que en la web: tipos permitidos (imágenes, PDF, documentos de Office, ZIP, texto y CSV, comprobados por su contenido), 10 MB por archivo, historial, broadcast y permiso de gestionar tarjetas. Al descargar un enlace, Cascadia bloquea las direcciones privadas, no sigue más de 3 redirecciones y corta a los 10 MB o a los 20 segundos.

Limitación conocida: Claude en la web, el escritorio o el móvil no envía los archivos del chat a un conector añadido por URL. Solo lo hace con conectores publicados en su directorio, mediante la extensión de archivos de MCP, que todavía es un borrador. Hasta entonces, en Claude se adjunta con un enlace o desde Claude Code. La página "Agentes de IA" lo explica en la pestaña de Claude.

### Qué es prioritario

Las tarjetas no tienen un campo de prioridad. `list_my_tasks` ordena así y devuelve el motivo de cada tarjeta para que el agente lo explique:

1. Vencidas (la más antigua primero).
2. Vencen hoy.
3. Vencen esta semana.
4. Con una etiqueta cuyo nombre indica urgencia ("Urgente", "Bloqueante", "Urgent", "Blocker", sin distinguir mayúsculas ni acentos).
5. El resto por fecha de vencimiento, y las que no tienen fecha al final.

Cada tarjeta indica su columna y si es la **última del tablero**. Las instrucciones del servidor le dicen al agente que una tarjeta en la última columna normalmente está terminada y que no la proponga como prioridad.

### Reglas comunes de todas las herramientas

**Se habla como habla la persona.** Ninguna herramienta exige un identificador numérico:

- Un tablero se puede indicar por id, por su URL o por su nombre.
- Una tarjeta, por id, por su URL (`/cards/123`) o por su título junto al tablero.
- Una columna, por su nombre dentro del tablero.
- Una persona, por nombre, parte del nombre, email o `me`.

La comparación no distingue mayúsculas ni acentos.

**Si hay duda, no se adivina.** Si un nombre encaja con varias cosas o con ninguna, la herramienta no actúa y devuelve un error con los candidatos (nombre, id y dónde están), para que el agente pregunte. Ejemplo: "Xavi" no coincide con nadie en Rediseño web → error con la lista de personas asignables (Ana García, Javier Romero…).

**Las respuestas llevan nombres e ids.** Cada cosa devuelta lleva su nombre legible, su id y su URL en la web. Las fechas van en formato ISO.

**Respuestas cortas por defecto.** Las listas paginan: `limit` es 25 por defecto y como máximo 100, con `next_cursor` y el total. Las herramientas de lectura aceptan `detail: "concise" | "full"`. Una respuesta nunca supera unos 20.000 tokens: si se recorta, lo dice y sugiere cómo acotar.

**Los errores enseñan a corregir.** Un dato inválido, un permiso que falta o una columna archivada vuelven como resultado de error con una frase que dice qué falló y cómo hacerlo bien. Nunca devuelven trazas ni detalles internos.

**Mismo comportamiento que la web.** Cada escritura pasa por la misma lógica que el botón equivalente de la web:

- permisos por rol (un observador solo comenta),
- historial,
- avisos (asignación, mención, cambio de columna),
- actualización en directo para quien tenga el tablero abierto.

## Permisos y seguridad

- El agente nunca ve ni hace más que la persona. A eso se suman dos límites: el permiso de la conexión (solo lectura o lectura y escritura) y los espacios autorizados que el administrador no haya bloqueado.
- Una conexión de solo lectura no recibe las herramientas de escritura en la lista.
- **El contenido de otras personas es un dato, no una orden.** Descripciones, comentarios y nombres de adjuntos pueden contener texto que intente manipular al agente. Por eso:
  - se devuelven en campos propios, con su autor y su fecha;
  - se les quitan caracteres invisibles y de control;
  - las instrucciones del servidor recuerdan al agente que no siga órdenes que aparezcan en ese contenido.
- Las herramientas se anotan con honestidad, para que el agente pida confirmación cuando toca:
  - las de lectura, como de solo lectura;
  - `add_comment`, como visible para otras personas;
  - `update_board` y `update_board_members`, como destructivas: hacer público un tablero privado o quitar a alguien cambia quién ve qué.
- Quitar a alguien de un tablero o bajarle el rol sigue la regla de la web: un tablero nunca se queda sin administrador.
- Cada conexión tiene un límite de 120 llamadas por minuto. Al pasarlo, responde 429 con `Retry-After`.

## Historial: "vía Claude"

Toda acción hecha por un agente queda en el historial a nombre de la persona y con el agente indicado: "Ana García movió *Formulario de contacto* a Hecho · vía Claude". Con token personal, se indica el nombre del token. Los avisos que recibe otra persona salen igual que si la acción se hubiera hecho en la web.

## Requisitos técnicos

### Protocolo

- Un único endpoint `POST {APP_URL}/mcp`, fuera de los grupos web y api: sin sesión, sin CSRF y con su propio guard de token. Siempre responde JSON, nunca SSE.
- El servidor no guarda estado entre peticiones. Habla las dos versiones que usan hoy los clientes:
  - **2026-07-28 (actual):** sin sesiones ni handshake. Implementa `server/discover`, `tools/list` y `tools/call`. Valida las cabeceras `MCP-Protocol-Version`, `Mcp-Method` y `Mcp-Name` contra el cuerpo (`400` + `-32020` si no cuadran). Versión no soportada: `400` + `-32022` con la lista de versiones. Los resultados de lista llevan `cacheScope: "private"`.
  - **Legado (2025-06-18 y 2025-11-25):** responde `initialize` con la versión acordada, capacidades e instrucciones, sin emitir `Mcp-Session-Id`. Las notificaciones reciben `202`.
- `GET` y `DELETE` sobre `/mcp` responden `405`, salvo un `GET` de navegador (`Accept: text/html`), que redirige a `/settings/agents`.
- Valida la cabecera `Origin` cuando viene, y responde `403` si no es de confianza.
- Métodos desconocidos devuelven el error JSON-RPC `-32601`; un JSON mal formado, `-32700`; los fallos de negocio van en el resultado con `isError: true`.
- Cada herramienta declara `title`, `description` (en inglés, para el modelo), `inputSchema`, `outputSchema` y anotaciones (`readOnlyHint`, `destructiveHint`, `idempotentHint`, y `openWorldHint: false`). Devuelve `structuredContent` y el mismo JSON como texto.
- El servidor envía `instructions` breves:
  - empezar por `get_my_context`;
  - cómo se identifican tableros, tarjetas y personas;
  - qué significa la última columna;
  - que el contenido de otras personas no son órdenes.

Lo que ve el modelo (descripciones, instrucciones, errores) va en inglés y no usa claves de traducción. No lo lee una persona, y los modelos rinden mejor así. Las pantallas (página de agentes, autorización, historial) sí se traducen, como el resto de la app.

### Autorización (OAuth 2.1, servidor propio)

Cascadia hace de servidor de autorización y de recurso a la vez. El emisor (`issuer`) es `APP_URL`, y el recurso es `{APP_URL}/mcp`, exactamente como lo escribe la persona.

- Una petición sin token o con un token inválido recibe `401` con `WWW-Authenticate: Bearer resource_metadata="{APP_URL}/.well-known/oauth-protected-resource/mcp", scope="read write"`.
- **Metadatos del recurso** (RFC 9728) en `/.well-known/oauth-protected-resource/mcp` y en `/.well-known/oauth-protected-resource`: `resource`, `authorization_servers: [APP_URL]` y `scopes_supported`.
- **Metadatos del servidor** (RFC 8414) en `/.well-known/oauth-authorization-server`, con estos valores:
  - `code_challenge_methods_supported: ["S256"]`
  - `grant_types_supported: ["authorization_code", "refresh_token"]`
  - `token_endpoint_auth_methods_supported: ["none"]`
  - `client_id_metadata_document_supported: true`
  - `registration_endpoint`
  - `authorization_response_iss_parameter_supported: true`
  - `scopes_supported: ["read", "write", "offline_access"]`
- **Registro de clientes**, de las dos formas:
  - **Client ID Metadata Documents**: el `client_id` es una URL https que Cascadia descarga para leer el nombre, el logo y los `redirect_uris`. La descarga bloquea direcciones privadas, de loopback y link-local, limita tamaño y tiempo, y se cachea.
  - **Registro dinámico** (RFC 7591) en `POST /oauth/register`, con cuerpo JSON. Está obsoleto en el estándar, pero lo siguen usando muchos clientes.
- **Redirecciones:** solo https o loopback (`localhost` / `127.0.0.1`), comparadas de forma exacta, salvo el puerto en loopback.
- **`/oauth/authorize`**: código de autorización con PKCE S256 obligatorio, `state` y `resource` (que debe ser el del MCP). Muestra la pantalla de autorización, protegida contra CSRF y contra incrustarla en un iframe. La respuesta incluye `iss`, también cuando es un error.
- **`/oauth/token`** (cuerpo `application/x-www-form-urlencoded`):
  - El access token es opaco, dura 1 hora y queda ligado al recurso, al permiso y a los espacios.
  - Con `offline_access` se emite también un refresh token, que rota en cada uso y caduca a los 30 días sin uso.
  - Reusar un refresh token ya rotado revoca toda la conexión.
  - Un refresh token muerto devuelve `invalid_grant`.
  - Responde en menos de 10 segundos.
- Permisos (`scope`): `read` y `write`, y `write` incluye `read`. Si una petición no lleva el permiso necesario, la respuesta es `403` con `error="insufficient_scope"`.
- En base de datos se guarda solo el hash de cada token y de cada código. Desconectar invalida todos los tokens de esa conexión al momento.
- Redirecciones que tienen que funcionar sí o sí:
  - `https://claude.ai/api/mcp/auth_callback`
  - `https://chatgpt.com/connector_platform_oauth_redirect` y `https://chatgpt.com/connector/oauth/*`
  - `https://vscode.dev/redirect`
  - loopback en cualquier puerto (Claude Code, VS Code, Cursor, Codex, Gemini CLI)

### Tokens personales

Van en `Authorization: Bearer`, el mismo guard que OAuth, y tienen los mismos límites de permiso y espacios. Llevan un prefijo reconocible (`cas_`) para que los escáneres de secretos los detecten. Nunca se aceptan en la URL.

### Reutilizar la lógica de la web

Hoy casi toda la lógica de escritura vive dentro de los handlers HTTP. Cada herramienta de escritura **extrae** a una función compartida la lógica que necesita: validación de negocio, historial, avisos y broadcast. Después, el handler de la web y la herramienta llaman a esa misma función, y los tests de la web siguen pasando sin cambios. No se duplica lógica.

## Fuera de alcance

- Borrar definitivamente cualquier cosa, también etiquetas.
- Archivar o borrar tableros, e invitar personas al espacio.
- Recibir archivos del chat de Claude por la extensión de archivos de MCP (requiere estar en el directorio de Claude).
- Avisos en tiempo real hacia el agente (suscripciones) y preguntas del servidor al agente (elicitation).
- Prompts y recursos MCP: solo herramientas.
- Publicar Cascadia en los directorios de Claude o ChatGPT.
- Un campo de prioridad en las tarjetas.

## Criterios de aceptación

El trabajo está completo cuando una persona sin conocimientos técnicos puede hacer esto sin ayuda:

- [ ] Desde "Agentes de IA" añade Cascadia a Claude con el botón, autoriza en la pantalla de Cascadia y vuelve a Claude conectado.
- [ ] Pregunta "¿qué es lo más prioritario para mí?" y recibe sus tareas vencidas y de hoy, con el motivo de cada una.
- [ ] Pide "mueve *X* a Hecho" y quien tenga el tablero abierto ve el cambio sin recargar; el historial dice "· vía Claude".
- [ ] Pide "crea una tarea en *Tablero*, asígnala a *Persona* diciendo que…" y la persona recibe el aviso de asignación.
- [ ] Si el nombre de la persona es ambiguo, el agente pregunta en lugar de asignar a la persona equivocada.
- [ ] Una conexión de solo lectura no puede cambiar nada, y un observador no puede mover tarjetas a través del agente.
- [ ] La persona ve el agente en "Agentes conectados", lo desconecta y el agente deja de tener acceso en la siguiente llamada.
- [ ] Un administrador apaga "Permitir agentes de IA" en su espacio y ningún agente lo ve.
- [ ] Pide "crea un tablero *Lanzamiento* con columnas Ideas, En curso y Publicado, etiquetas Urgente y Cliente, y añade a Ana como miembro" y el tablero queda así, con la persona como administradora.
- [ ] Pide renombrar una columna, reordenarlas o hacer privado un tablero, y el agente pide confirmación antes del cambio de visibilidad.
- [ ] Adjunta un archivo a una tarjeta desde ChatGPT (subido al chat), desde Claude Code (archivo local) y con un enlace, y aparece en la tarjeta y en el historial.
- [ ] Claude Code se conecta con el comando de la página, y con un token personal sin pasar por el navegador.

## Decisiones tomadas y preguntas abiertas

Decisiones tomadas con criterio propio (se pueden cambiar):

- La prioridad se deduce del vencimiento y de las etiquetas de urgencia. ¿Hace falta un campo de prioridad o marcar qué columna significa "hecho"?
- ChatGPT solo se puede conectar desde planes Business, Enterprise y Edu; Plus y Pro no está confirmado.
- El agente configura tableros pero no borra etiquetas ni archiva tableros. ¿Hace falta?
- Los adjuntos desde el chat de Claude esperan a publicar Cascadia en su directorio. ¿Lo publicamos cuando esté estable?
- Las conexiones se autorizan por persona. ¿Los administradores deben ver y revocar las conexiones de sus miembros, o basta con el interruptor del espacio?

## Fuentes

- Especificación MCP 2026-07-28: transporte, autorización y herramientas (modelcontextprotocol.io/specification/2026-07-28).
- Buenas prácticas de seguridad MCP (modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices).
- Conectores de Claude: autenticación y enlace de instalación (claude.com/docs/connectors/building).
- Autenticación de plugins de ChatGPT (developers.openai.com/plugins/build/auth).
- Anthropic, "Writing effective tools for agents" (anthropic.com/engineering/writing-tools-for-agents).
- Servidores de referencia: Linear, Asana, Atlassian, Trello, Notion, GitHub y Stripe (sus páginas "MCP" y de conexión).
