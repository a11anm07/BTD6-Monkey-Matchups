import type { MouseEvent } from 'react';

export const catalogHref = '#/';

export function entityHref(id: string) {
  return '#/entity/' + encodeURIComponent(id);
}

export function isPlainLinkClick(event: MouseEvent<HTMLAnchorElement>) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}
