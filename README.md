# SBRP WebCity

Versión de desarrollo para Spanish Barcelona Roleplay. Toda la economía es IC. Utiliza exclusivamente identidades inventadas para los personajes.

## Arranque en Windows

Con Node.js 24 y npm, abre PowerShell en esta carpeta. Si el directorio ya contiene node_modules y dist puedes ejecutar directamente el último comando.

```powershell
npm ci
npm run build
npm test
node --env-file-if-exists=.env local.js
```

Abre [WebCity local](http://127.0.0.1:4173). Para parar el proceso pulsa Ctrl+C en esa terminal. Si ya hay un proceso ocupando el puerto, ciérralo antes de cambiar la configuración. El directorio .data-local contiene la base persistente de esa instalación. No lo compartas ni lo subas a Git. El servidor local solo escucha en 127.0.0.1. No lo expongas mediante un túnel.

Sin DISCORD_ID hay dos accesos exclusivamente locales sin permisos institucionales. Cada cuenta puede crear dos personajes. Las cuentas bancarias empiezan a cero. Elige la plaza 01 o 02. Sube una foto IC desde tu dispositivo (JPG, PNG o WebP de hasta 12 MB). Comprueba el recorte cuadrado, completa el nombre IC, la fecha de nacimiento y la nacionalidad. La edad se calcula en la zona horaria de Barcelona. Cada plaza conserva su foto y puedes cambiarla desde Perfil. Crea un perfil de Telegram para publicar texto e imágenes en el muro de la comunidad. Para probar operaciones institucionales usa el entorno de pruebas automatizadas o configura Discord.

## Activar Discord

1. En [Discord Developer Portal](https://discord.com/developers/applications) selecciona New Application, llámala SBRP WebCity y copia Application ID de General Information.
2. En OAuth2 añade y guarda la URI exacta `http://127.0.0.1:4173/api/city?route=callback`. Conserva la aplicación como cliente confidencial. Obtén Client Secret en OAuth2. Si ya existe otro secreto en uso, coordina cualquier rotación antes de restablecerlo.
3. Si no tienes .env, ejecuta `Copy-Item .env.example .env`. Edita .env localmente. Pon Application ID en DISCORD_ID y Client Secret en DISCORD_SECRET. Nunca envíes el secreto por chat ni lo guardes en Git. No uses variables que empiecen por VITE_ para credenciales.
4. Reinicia local.js y accede con Discord. No hace falta un bot. Se solicitan [identify y guilds.members.read](https://docs.discord.com/developers/resources/user#get-current-user-guild-member). El servidor canjea el código, obtiene el perfil y valida la pertenencia. El servidor reutiliza la verificación por sesión durante un máximo de cinco minutos en la selección y alta de personajes y 45 segundos en las lecturas del escritorio. Las demás escrituras vuelven a verificar los permisos. La cookie contiene un identificador aleatorio, caduca a las ocho horas y lleva HttpOnly y SameSite=Lax. En producción requiere HTTPS. Los tokens OAuth permanecen en la tabla privada de sesiones. Protege la base y sus copias como secretos.
5. Con el rol de administración, crea y selecciona tu personaje y abre Administración. Para iniciar la economía usa Ajustar saldo con Abono, número de cuenta y motivo. Tesorería es la cuenta 1. Los catálogos iniciales incluyen 69 modelos, 10 herramientas, dos licencias y 12 viviendas IC propias de WebCity. No hay sincronización con Roblox. Los precios de vehículos son estimaciones. En productos escribe Vehículos como categoría para dar de alta un vehículo.

### Matriz de Discord

Servidor `907442123123601408`. La única fuente de IDs es [server/roles.js](server/roles.js). Los IDs son cadenas de texto para evitar redondeos.

| Rol | ID | Facultades |
| --- | --- | --- |
| Jueces | 1588135955536150547 | Justicia, expedientes, órdenes, embargos y licencias |
| Gobierno / President | 1467579157096562911 | Gobierno, Hacienda, Tesorería, canales y boletín |
| Mossos d'Esquadra | 1000484335859798066 | PDA y placa ME |
| Cuerpo Nacional de Policía | 1492675912058273842 | PDA y placa CNP |
| Guardia Urbana de Barcelona | 1401658101765111848 | PDA y placa GUB |
| Administración | 1275563945024946239 | Panel general y niveles administrativos |

Solo el encargado de empresas (1501182905416679555) resuelve solicitudes de empresas y cotización. El código penal IC es provisional y editable.

Los tres cuerpos disponen de consulta, informes, multas y cierre de sus propias actuaciones. Si hay varios cuerpos se elige entre los acreditados. La placa se genera a partir del cuerpo y del número IC. Los permisos se acumulan. Dirección no sustituye al juez, al agente ni al Gobierno. El ciudadano consulta sus obligaciones fiscales en Banco. El administrador puede delegar áreas internas a otras cuentas, nunca a sí mismo. Son independientes de los roles institucionales y se revocan desde Administración. No se puede delegar dirección general, Gobierno, Hacienda, Justicia o Policía desde WebCity.

### Validación pendiente con cuentas reales

Comprueba una cuenta sin pertenencia, otra sin roles y cada fila de la tabla. Añade dos roles a una cuenta, comprueba los dos accesos y retira uno manteniendo su ventana abierta. Comprueba que una escritura restringida se rechaza al retirar el rol. Las lecturas del escritorio pueden tardar hasta 45 segundos más el intervalo de actualización en reflejar un cambio. El escritorio se refresca cada 12 segundos con la pestaña activa, sujeto a disponibilidad de Discord y temporizadores del navegador. Si Discord no verifica la pertenencia, se deniega el acceso. Si caduca el token, cierra sesión y vuelve a entrar.

## Supabase y Vercel

1. Crea un proyecto de [Supabase](https://supabase.com/dashboard). En SQL Editor ejecuta [schema.sql](schema.sql) como propietario. Se crea el esquema city con RLS y sin políticas de acceso público. No lo añadas a los esquemas públicos de la API. El backend debe usar el propietario del esquema o un rol de servidor con los permisos adecuados. Prepara un rol con privilegios mínimos antes de producción.
2. En Connect copia la URI de PostgreSQL del [pooler de transacciones](https://supabase.com/docs/guides/database/connecting-to-postgres). Sustituye la contraseña codificada para URL y guarda la URI como DATABASE_URL exclusivamente en el servidor. Usa TLS con verificación de certificado. Para cargar también el catálogo y la dotación inicial de 50.000.000.000 € una sola vez, ejecuta npm run db desde esta carpeta con la conexión configurada. El servidor local siempre usa PGlite para aislar las pruebas.
3. Sube el repositorio a un remoto privado e importa su raíz en [Vercel](https://vercel.com/new). Selecciona Vite y Node 24, compilación npm run build, salida dist. La función [api/city.js](api/city.js) sirve la API. No publiques solo dist. No uses local.js como servidor público.
4. En Settings → Environment Variables de producción configura DATABASE_URL, DISCORD_ID, DISCORD_SECRET y APP_URL con el origen HTTPS asignado sin barra final. Añade a Discord ese mismo origen seguido de /api/city?route=callback. Vuelve a desplegar tras configurar las variables. Usa otra base y aplicación Discord para previsualizaciones.
5. Verifica inicio, cierre, separación de cuentas, permisos y recuperación de datos tras redespliegue. Prueba con cuentas de ensayo antes de abrir la ciudad. Los servicios gratuitos tienen cuotas y posibles pausas. No se garantiza disponibilidad permanente.

## Pruebas y alcance

- npm test comprueba PostgreSQL embebido, roles por ID, revocación, protección de cuenta, idempotencia, nóminas, impuestos, multas, embargos, compras, licencias, inventario, mensajería, bolsa, permisos y persistencia.
- npm run build comprueba TypeScript y genera el frontend. Con Microsoft Edge instalado puedes ejecutar node test/browser.js tras compilar. Usa el puerto 4174 y una base efímera.
- El acceso real a Discord, el pooler externo, la publicación y la carga concurrente en producción quedan sin verificar hasta disponer de los servicios. Las pruebas locales no certifican la seguridad de producción.
- Telegram permite imágenes y conserva los chats anteriores en privado. Las imágenes de catálogo se enlazan desde cdn.discordapp.com. Las fotos IC se reciben como archivo y se guardan en la tabla privada portraits. Al actualizar instalaciones remotas anteriores, vuelve a ejecutar schema.sql antes de desplegar. La renovación de permisos y de datos se hace mediante consultas periódicas. No hay suscripciones Supabase Realtime.
- La bolsa implementa una curva de oferta lineal configurable con recompra por el emisor según liquidez. Faltan factores de resultados y acontecimientos. Las tarjetas tienen estado, sin múltiples tarjetas por cuenta. Nóminas y liquidaciones son manuales. Los informes consolidados de presupuesto por periodo, la contabilidad avanzada y los procedimientos judiciales complejos requieren ampliación.
- Los módulos usan formularios y registros comunes con vistas específicas. La base carga colecciones completas en el servidor, serializa escrituras y muestra los 250 últimos asientos de auditoría. Antes de abrir a gran escala hay que paginar, evaluar límites de Discord, proteger y depurar tokens caducados, revisar permisos y privacidad, probar copias, restauración, abuso y concurrencia. Consulta [ARQUITECTURA.md](ARQUITECTURA.md).
