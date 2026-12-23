/** Reads ?redirect= from the current page, allowing only paths inside the given area of this site. */
export function redirectTarget(area: '/admin' | '/dashboard'): string {
  const target = new URLSearchParams(window.location.search).get('redirect') || '';
  const inArea = target === area || target.startsWith(`${area}/`);
  return inArea && !target.includes('\\') && target !== '/admin/login' ? target : area;
}
