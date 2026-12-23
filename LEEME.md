# Agenda LvL Up

App de reservas para barberías con tarjeta de sellos. HTML, CSS y JavaScript sin compilar, con Supabase como servidor. Todo en planes gratis.

## Ponerla en línea

1. En GitHub crea un repositorio público, por ejemplo `agenda-lvlup`, y sube el contenido de esta carpeta (con `index.html` en la raíz).
2. En el repositorio: Settings, Pages, Source "Deploy from a branch", rama `main`, carpeta `/ (root)`. En un par de minutos queda en `https://TU-USUARIO.github.io/agenda-lvlup/`.
3. En Supabase, proyecto **LvL Up**, abre SQL Editor y ejecuta esto para obtener tu código de administrador general. Sirve una vez; no lo compartas:

```sql
insert into ag_codes (code, kind, platform, note)
values (ag__newcode(), 'shop', true, 'Administrador general')
returning code;
```

4. Abre `https://TU-USUARIO.github.io/agenda-lvlup/#crear`, escribe el código, tu correo y una contraseña, y crea la primera barbería.
5. En Ajustes revisa servicios, precios, horarios y tarjeta. En "Link y QR" está el link para tus clientes.

La base (`001_agenda.sql`, `002_mejoras.sql` y `003_marca.sql`) y la función `ag-signup` ya están instaladas en ese proyecto. `js/config.js` ya apunta a él; la clave que contiene es la pública.

## Vender a otra barbería

Panel, "Barberías de la plataforma", "Código para una barbería". Envíale el código y el link `#crear`. Cada barbería ve solo sus datos. Desde ahí también puedes pausarla.

## Cada barbero con su acceso

Ajustes, Equipo y horarios, "Dar acceso". Le llega un código y crea su cuenta. Ve la agenda, los clientes y los sellos; solo el dueño cambia precios, horarios y ajustes o elimina clientes.

## Funciones del día a día

- **Lista de espera:** el cliente se anota al reservar. En la agenda, "Lista de espera" abre WhatsApp con el mensaje listo.
- **Confirmar asistencia:** el recordatorio lleva un link donde el cliente confirma, cambia o cancela.
- **Clientes fijos:** en "Nueva hora", usa "Repetir" para agendar cada 1 a 4 semanas.
- **Avisos:** con el panel abierto suena un aviso por cada reserva en línea. "Activar avisos" muestra además la notificación del navegador.
- **Comisiones:** define el porcentaje en Equipo y horarios; el total aparece en Resumen. Solo lo ve el dueño.

## Límites de los planes gratis

- Supabase pausa los proyectos gratis tras unos días sin uso. Con reservas diarias no pasa; si ocurre, se reactiva desde supabase.com con "Restore project".
- Supabase gratis no incluye respaldos descargables automáticos: exporta los clientes a CSV cada cierto tiempo.
- Los avisos por WhatsApp los envía una persona con un toque. El envío automático requiere la API de WhatsApp, que es pagada.
- Recuperar contraseña por correo necesita configurar un servidor de correo en Supabase. Quien ya entró puede cambiarla en Ajustes, Mi cuenta. Si la olvidó, se cambia desde Authentication, Users.

## Instalar en otro proyecto de Supabase

Ejecuta en orden `supabase/001_agenda.sql`, `002_mejoras.sql` y `003_marca.sql` (carpeta `supabase`) en SQL Editor, publica `supabase/functions/ag-signup` con la verificación JWT desactivada (la función revisa el código por su cuenta) y cambia `url` y `key` en `js/config.js`.

`supabase/pruebas.sql` son las pruebas de seguridad y reservas: ejecútalas solo en una base local vacía, nunca en la real.

## Ver la demostración

Agrega `?demo` a la dirección: usa datos de ejemplo guardados en el navegador, sin tocar los reales.
