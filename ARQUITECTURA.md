# SBRP WebCity · diseño

React y TypeScript sirven un escritorio estático. Una función Node valida la sesión Discord, resuelve los roles y entrega una proyección por personaje. La API solo acepta órdenes de dominio. El cliente no escribe tablas ni decide precios, saldos, titularidad o permisos. Las ventanas comparten una instantánea que se renueva por sondeo y tras cada operación.

PostgreSQL central, esquema privado con RLS sin políticas públicas. PGlite ejecuta el mismo SQL en desarrollo. Usuarios → sesiones y cuentas de personaje → cuentas de empresa y organismos. La cuenta también identifica al titular IC. Los expedientes, activos y contratos tienen dos referencias de cuenta y una referencia opcional a otro registro. El diario de movimientos conserva origen, destino y céntimos. La auditoría conserva cambios y claves de idempotencia.

Cada escritura bloquea la fila de control antes de leer el estado y confirma en una transacción. Esta primera arquitectura sacrifica concurrencia de escritura para simplificar la consistencia. Adecuada para probar una comunidad pequeña. Para crecer, paginar las consultas por dominio, dividir los bloqueos por agregado y medir contención.

Facultades independientes de policía, justicia, gobierno, hacienda, economía, personajes, empresas, organismos, sistemas, auditoría y dirección general. Solo dirección delega. Telegram tiene un muro público de la comunidad. Los chats antiguos siguen restringidos a sus participantes. Los datos son ficticios del rol. No introducir documentos ni dinero reales.
