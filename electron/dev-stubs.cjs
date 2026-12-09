// Development-only packages that are aliased out of the packaged desktop server.
// They are never called in NODE_ENV=production; reaching one means a code path leaked into
// the desktop build, so it throws loudly instead of silently shipping a broken feature.
const unavailable = (name) =>
  function unavailableInDesktop() {
    throw new Error(
      `[Hesb Desktop] '${name}' is a development-only module and is not part of the packaged app.`
    );
  };

module.exports = {
  createServer: unavailable('vite'),
  build: unavailable('esbuild'),
  default: unavailable('module'),
  tailwindcss: unavailable('@tailwindcss/vite'),
  react: unavailable('@vitejs/plugin-react'),
};