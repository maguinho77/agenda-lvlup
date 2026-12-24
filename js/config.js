// Conexión a Supabase. La clave "publishable" es pública por diseño: la seguridad está en la base de datos.
window.CFG = {
  url: 'https://xctkxpwnkbrelbkaniwj.supabase.co',
  key: 'sb_publishable_XFxc1wrEJ8_vdTsTRDaIrg_Em9Ad0Rv',
  slug: '',        // link de tu barbería por defecto, por ejemplo 'el-filo'
  mudados: { '807studio': '307studio' },   // links antiguos que llevan a la barbería con su link nuevo
  // true = datos de ejemplo guardados solo en el navegador. Las vistas previas de Cloudflare (rama-agenda-lvlup...) siempre los usan, para no tocar los datos reales
  demo: /-(agenda-lvlup|level-glow)\.[^.]+\.workers\.dev$/.test(location.hostname)
};
