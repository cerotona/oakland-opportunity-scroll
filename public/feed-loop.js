export function shouldWrapFeed({ direction, scrollTop, scrollHeight, clientHeight, cardCount }) {
  return direction > 0 && cardCount > 1 && scrollTop >= scrollHeight - clientHeight - 3;
}
