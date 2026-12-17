'use client';

import { useEffect, useRef } from 'react';

export default function WingField() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = ref.current!;
    if (!('IntersectionObserver' in window)) return;

    let inView = false;
    const sync = () => field.toggleAttribute('data-flying', inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(field);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  return (
    <div className="wing-field" ref={ref} aria-hidden="true">
      <div className="wing-pair" />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
