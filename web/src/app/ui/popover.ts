/** Posiciona um popover fixo junto ao gatilho, abrindo para cima se faltar espaço. */
export function placePopover(
  anchor: HTMLElement,
  pop: HTMLElement,
  minWidth = 0,
) {
  const margin = 8;
  const a = anchor.getBoundingClientRect();
  const viewportW = window.innerWidth;
  const viewportH = window.innerHeight;
  const availableW = Math.max(120, viewportW - margin * 2);
  const width = Math.min(Math.max(a.width, minWidth), availableW);
  pop.style.minWidth = `${Math.min(a.width, availableW)}px`;
  pop.style.maxWidth = `${availableW}px`;
  const height = pop.offsetHeight;
  const popW = Math.min(pop.offsetWidth || width, availableW);
  const below = viewportH - a.bottom - margin;
  const above = a.top - margin;
  const openUp = below < height + 8 && above > below;
  let top = openUp ? a.top - height - 4 : a.bottom + 4;
  if (!openUp && top + height > viewportH - margin)
    top = Math.max(margin, viewportH - margin - height);
  if (openUp && top < margin) top = margin;
  const left = Math.min(
    Math.max(margin, openUp ? a.left : a.left),
    Math.max(margin, viewportW - popW - margin),
  );
  pop.style.top = `${top}px`;
  pop.style.left = `${left}px`;
  pop.dataset.side = openUp ? "top" : "bottom";
}
