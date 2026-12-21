/** Posiciona um popover fixo junto ao gatilho, abrindo para cima se faltar espaço. */
export function placePopover(
  anchor: HTMLElement,
  pop: HTMLElement,
  minWidth = 0,
) {
  const a = anchor.getBoundingClientRect();
  const width = Math.max(a.width, minWidth);
  pop.style.minWidth = `${width}px`;
  const height = pop.offsetHeight;
  const below = window.innerHeight - a.bottom;
  const top =
    below < height + 12 && a.top > below ? a.top - height - 4 : a.bottom + 4;
  const left = Math.min(
    Math.max(8, a.left),
    window.innerWidth - Math.max(width, pop.offsetWidth) - 8,
  );
  pop.style.top = `${Math.max(8, top)}px`;
  pop.style.left = `${left}px`;
}
