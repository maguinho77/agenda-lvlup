// Conexión a Supabase, la misma base de Level Cutz. La clave "publishable" es pública por diseño: la seguridad está en la base de datos.
window.CFG = {
  url: 'https://xctkxpwnkbrelbkaniwj.supabase.co',
  key: 'sb_publishable_XFxc1wrEJ8_vdTsTRDaIrg_Em9Ad0Rv',
  slug: '',        // link de un salón por defecto
  // true = datos de ejemplo guardados solo en el navegador. Las vistas previas de Cloudflare (rama-agenda-lvlup...) siempre los usan, para no tocar los datos reales
  demo: /-(agenda-lvlup|level-glow)\.[^.]+\.workers\.dev$/.test(location.hostname)
};
