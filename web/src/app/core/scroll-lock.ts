let locks = 0;

/** Trava a rolagem do fundo enquanto modal, gaveta ou folha estiver aberta. */
export function lockScroll() {
  if (typeof document === "undefined") return;
  if (locks++ === 0) document.body.classList.add("scroll-locked");
}
export function unlockScroll() {
  if (typeof document === "undefined") return;
  if (locks === 0) return;
  if (--locks === 0) document.body.classList.remove("scroll-locked");
}
