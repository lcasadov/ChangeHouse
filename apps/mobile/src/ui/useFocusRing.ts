import { borderWidth, useTheme } from '@changehouse/ui';
import { useState } from 'react';

/** En la web, solo si el navegador cree que hace falta verlo (teclado); fuera de ella, siempre. */
function shouldShow(event?: { target?: unknown }): boolean {
  const node = event?.target as { matches?: (selector: string) => boolean } | null | undefined;
  return typeof node?.matches === 'function' ? node.matches(':focus-visible') : true;
}

/** Anillo de foco con el token `color.focus`: manejadores y estilo a añadir al control. */
export function useFocusRing() {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return {
    onFocus: (event?: { target?: unknown }) => {
      setFocused(shouldShow(event));
    },
    onBlur: () => {
      setFocused(false);
    },
    style: focused
      ? ({
          outlineColor: theme.color.focus,
          outlineOffset: borderWidth.thick,
          outlineStyle: 'solid',
          outlineWidth: borderWidth.thick,
        } as const)
      : undefined,
  };
}
