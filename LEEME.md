# Agenda Level Cutz

App de reservas para barberías con tarjeta de sellos. HTML, CSS y JavaScript sin compilar, con Supabase como servidor. Todo en planes gratis.

## Dónde está

- **Sitio:** https://agenda-lvlup.lvlcutz.workers.dev/ (Cloudflare Workers, plan gratis). Cada cambio en la rama `main` se publica solo.
- **Panel:** https://agenda-lvlup.lvlcutz.workers.dev/#panel
- **Clientes de una barbería:** https://agenda-lvlup.lvlcutz.workers.dev/?b=LINK, por ejemplo `?b=813-studio`
- **Datos:** Supabase, proyecto LvL Up. Ya tiene instaladas `001_agenda.sql`, `002_mejoras.sql`, `003_marca.sql`, `004_vender.sql`, `005_traspaso.sql`, `006_pagos.sql`, `007_icono.sql`, `008_perfil.sql`, `009_avisos.sql`, `010_una_hora.sql` y las funciones `ag-signup`, `ag-pay` y `ag-push`.
- El sitio antiguo en GitHub Pages solo redirige al nuevo. No lo uses para operar: GitHub Pages no admite negocios en línea.

## Level Glow, la versión para salones de belleza

Está en la carpeta `glow/` y usa la misma base de datos (`supabase/011_belleza.sql`). Tu mismo correo y contraseña sirven en las dos.

- **Página de venta:** https://agenda-lvlup.lvlcutz.workers.dev/glow/salones
- **Panel:** https://agenda-lvlup.lvlcutz.workers.dev/glow/#panel
- **Clientas de un salón:** https://agenda-lvlup.lvlcutz.workers.dev/glow/?b=LINK

Crea los salones y sus códigos desde el panel de Level Glow: así parten con servicios y colores de belleza. Su código es una copia: un arreglo en `js/` no llega solo a `glow/js/`.

**Dirección propia (opcional, gratis):** en Cloudflare, Workers, importa este repositorio, nombre `level-glow`, carpeta raíz `glow`. Queda en https://level-glow.lvlcutz.workers.dev/ con los pagos ya autorizados. Hazlo antes de entregar links a los salones.

**Varios servicios en una reserva:** la clienta puede elegir hasta 5. Los hace seguidos una misma especialista, el precio y la duración se suman, y la visita suma un solo sello. Necesita `supabase/014_varios_servicios.sql`: aplícala antes de publicar.

## Vender a otra barbería

Panel, "Barberías de la plataforma", "Código para un cliente". Envíale el código y el link `#crear`. Cada barbería ve solo sus datos. Desde ahí también puedes pausarla. Con "Crear barbería" la creas tú y luego la traspasas.

## Pagos con Mercado Pago y Flow

Cada dueño conecta su propia cuenta en Ajustes, "Pagos y reseñas". Las claves quedan cifradas en Supabase Vault y se borran al desconectar o traspasar la barbería. Las devoluciones se hacen desde la cuenta de Mercado Pago o Flow.

**Si cambias la dirección del sitio**, autorízala o los pagos no partirán (termina en `/`):

```sql
insert into ag_sites values ('https://tu-dominio.cl/');
```

## Traspasar una barbería a su comprador

Panel, "Barberías de la plataforma", "Traspasar". El comprador entra a `#crear` con el código y crea su propia cuenta. Nunca entregues tu correo ni tu contraseña: tu cuenta controla toda la plataforma.

## Cada barbero con su acceso

Ajustes, Equipo y horarios, "Dar acceso". Le llega un código y crea su cuenta. Ve la agenda, los clientes y los sellos; solo el dueño cambia precios, horarios y ajustes o elimina clientes.

## Recuperar la contraseña por correo

En el panel, "¿Olvidaste tu contraseña?" envía un link para definir una nueva. Sirve en Level Cutz y Level Glow, y cada persona vuelve a la app desde donde lo pidió. El link vence en una hora y sirve una sola vez. Quien ya entró puede cambiarla en Ajustes, Mi cuenta. Si el correo falla, la cambias desde Authentication, Users.

**Se configura una sola vez** en supabase.com, proyecto LvL Up, Authentication:

1. **URL Configuration.** Site URL: `https://agenda-lvlup.lvlcutz.workers.dev/`. En Redirect URLs agrega estas dos, tal cual, con la `/` final:
   - `https://agenda-lvlup.lvlcutz.workers.dev/`
   - `https://agenda-lvlup.lvlcutz.workers.dev/glow/`

   Si publicas Level Glow en su propia dirección o cambias de dominio, agrega también esa dirección.
2. **Emails, SMTP Settings.** Activa "Enable custom SMTP" con los datos de tu servicio de correo. Con una cuenta de Gmail no necesitas dominio propio: servidor `smtp.gmail.com`, puerto `465`, usuario y remitente tu dirección de Gmail, y como clave una "contraseña de aplicación" (se crea en tu cuenta de Google, con la verificación en dos pasos activada). Escribe esa clave solo en Supabase, nunca en este repositorio. Si el servicio tiene seguimiento de clics, desactívalo: rompe el link.
3. **Emails, Templates, Reset password.** Asunto: `Define tu contraseña nueva`. Mensaje:

```html
<h2>Define tu contraseña nueva</h2>
<p>Pediste recuperar el acceso a tu panel. Toca el link para elegir una contraseña nueva:</p>
<p><a href="{{ .ConfirmationURL }}">Definir contraseña</a></p>
<p>Vence en una hora y sirve una sola vez. Si no lo pediste, ignora este correo: tu contraseña sigue igual.</p>
```

Prueba con una cuenta del equipo en las dos apps. Algunos correos de empresa abren los links para revisarlos y los dejan usados: en ese caso, cambia la contraseña a mano.

## Funciones del día a día

- **Lista de espera:** el cliente se anota al reservar. En la agenda, "Lista de espera" abre WhatsApp con el mensaje listo.
- **Confirmar asistencia:** el recordatorio lleva un link donde el cliente confirma, cambia o cancela.
- **Clientes fijos:** en "Nueva hora", usa "Repetir" para agendar cada 1 a 4 semanas.
- **Avisos:** con el panel abierto suena un aviso por cada reserva en línea y cuando un cliente cancela o cambia su hora. Esos avisos también llegan al celular del dueño si activó las notificaciones. "Activar avisos" muestra además la notificación del navegador.
- **Abono:** en Ajustes, "Pagos y reseñas", define el monto y cómo pagarlo. Se marca como recibido a mano en la agenda.
- **Liberar horas sin pagar (opcional, apagado al inicio):** se enciende en Ajustes, "Pagos y reseñas". Solo afecta a reservas que exigen pago o abono: quien elige pagar en el local nunca pierde su hora. Plazo: 60 minutos en línea y 24 horas con transferencia (`hold_online` y `hold_transfer`, en minutos). Si el pago llega tarde, la hora se recupera si sigue libre; si no, se avisa para ofrecer otra o devolver.
- **Reseñas:** con el link de Google cargado, las horas atendidas muestran "Pedir reseña".
- **Página de venta:** `barberias.html`. Quienes llenan el formulario aparecen en "Barberías de la plataforma", Interesados. Si activaste las notificaciones, además te llega un aviso al celular.
- **Comisiones:** define el porcentaje en Equipo y horarios; el total aparece en Resumen. Solo lo ve el dueño.

## Límites de los planes gratis

- Supabase pausa los proyectos gratis tras unos días sin uso. Con reservas diarias no pasa; si ocurre, se reactiva desde supabase.com con "Restore project".
- Supabase gratis no incluye respaldos descargables automáticos: exporta los clientes a CSV cada cierto tiempo.
- Los avisos por WhatsApp los envía una persona con un toque. El envío automático requiere la API de WhatsApp, que es pagada.
- El correo de prueba de Supabase solo escribe a miembros de tu organización y muy pocas veces por hora. Para el equipo hace falta un correo propio: ver "Recuperar la contraseña por correo".

## Instalar en otro proyecto de Supabase

Ejecuta en orden `supabase/001_agenda.sql`, `002_mejoras.sql`, `003_marca.sql`, `004_vender.sql`, `005_traspaso.sql`, `006_pagos.sql`, `007_icono.sql`, `008_perfil.sql`, `009_avisos.sql`, `010_una_hora.sql`, `011_belleza.sql`, `012_cambios.sql`, `012_fotos_guia.sql`, `013_plazo_abono.sql`, `014_varios_servicios.sql` y `015_interesados.sql` (carpeta `supabase`) en SQL Editor, publica `supabase/functions/ag-signup`, `ag-pay` y `ag-push` con la verificación JWT desactivada (cada una hace sus propias revisiones) y cambia `url` y `key` en `js/config.js` y `glow/js/config.js`. Configura también el correo como dice "Recuperar la contraseña por correo".

`supabase/pruebas.sql` son las pruebas de seguridad y reservas: ejecútalas solo en una base local vacía, nunca en la real. `supabase/pruebas_plazo.sql` prueba el plazo del abono, en otra base local vacía.

## Ver la demostración

Agrega `?demo` a la dirección: usa datos de ejemplo guardados en el navegador, sin tocar los reales.
