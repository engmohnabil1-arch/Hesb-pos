/**
 * Minimal Node ESM loader that stubs binary asset imports.
 *
 * The catalogue module imports showroom photos (jpg/png). Node cannot parse
 * those, so the verification script replaces them with an empty module.
 *
 * Usage:
 *   node --experimental-loader ./bench/image-stub-loader.mjs --import tsx \
 *        bench/sector-isolation.ts
 */
export async function resolve(specifier, context, nextResolve) {
  if (/\.(jpg|jpeg|png|gif|svg|ico|webp|woff2?)$/i.test(specifier)) {
    return {
      url: 'data:text/javascript,export default "";',
      shortCircuit: true,
      format: 'module',
    };
  }
  return nextResolve(specifier, context);
}
