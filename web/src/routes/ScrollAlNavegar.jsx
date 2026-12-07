import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function ScrollAlNavegar() {
  const { pathname } = useLocation();
  useEffect(() => {
    const reducir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo?.({ top: 0, behavior: reducir ? 'auto' : 'smooth' });
    document.getElementById('contenido')?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}
