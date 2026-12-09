// Loading fallback for lazy-loaded admin views (extracted from App.tsx,
// Phase 7 split step 2). Pure presentational component: no state, no props.
export function ViewSuspenseFallback() {
  return (
    <div className="w-full min-h-[50vh] flex items-center justify-center py-16" aria-busy="true" aria-live="polite">
      <div className="md3-card px-8 py-7 flex flex-col items-center gap-4">
        <span
          className="inline-block h-8 w-8 rounded-full border-2 animate-spin"
          style={{ borderColor: 'var(--md-sys-color-outline-variant)', borderTopColor: 'var(--md-sys-color-primary)' }}
        />
        <span className="text-sm font-bold text-[var(--md-sys-color-on-surface-variant)]">فتح الشاشة…</span>
      </div>
    </div>
  );
}
