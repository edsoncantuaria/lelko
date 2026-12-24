/** Teclado de abas acessíveis: setas, Home e End mudam a aba ativa e o foco. */
export function tabKeydown(
  event: KeyboardEvent,
  keys: readonly string[],
  current: string,
  select: (key: string) => void,
) {
  if (!keys.length) return;
  const index = Math.max(0, keys.indexOf(current));
  let next = -1;
  if (event.key === "ArrowRight") next = (index + 1) % keys.length;
  else if (event.key === "ArrowLeft")
    next = (index - 1 + keys.length) % keys.length;
  else if (event.key === "Home") next = 0;
  else if (event.key === "End") next = keys.length - 1;
  if (next < 0) return;
  event.preventDefault();
  select(keys[next]);
  const parent = (event.currentTarget as HTMLElement | null)?.parentElement;
  const buttons = parent?.querySelectorAll<HTMLElement>('[role="tab"]');
  buttons?.[next]?.focus();
}
