// Leave the complete illustrations visible without JavaScript or with reduced motion.
const drawings = Array.from(document.querySelectorAll('.about-drawing'), svg => ({
  svg,
  strokes: Array.from(svg.querySelectorAll('.ink path')),
}));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;
function paint() {
  frame = 0;
  const height = document.documentElement.clientHeight;
  for (const { svg, strokes } of drawings) {
    const box = svg.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (height - box.top) / (box.height + height * .13)));
    strokes.forEach((path, i) => {
      const drawn = Math.min(1, Math.max(0, progress * strokes.length - i));
      path.style.strokeDasharray = '1';
      path.style.strokeDashoffset = String(1 - drawn);
    });
  }
}
function requestPaint() {
  if (!frame) frame = requestAnimationFrame(paint);
}
function syncMotion() {
  if (reduced.matches) {
    removeEventListener('scroll', requestPaint);
    removeEventListener('resize', requestPaint);
    removeEventListener('pageshow', requestPaint);
    cancelAnimationFrame(frame);
    frame = 0;
    drawings.forEach(({ strokes }) => strokes.forEach(path => {
      path.style.removeProperty('stroke-dasharray');
      path.style.removeProperty('stroke-dashoffset');
    }));
  } else {
    addEventListener('scroll', requestPaint, { passive: true });
    addEventListener('resize', requestPaint);
    addEventListener('pageshow', requestPaint);
    requestPaint();
  }
}
reduced.addEventListener('change', syncMotion);
syncMotion();
