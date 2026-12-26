import { fireEvent, screen } from '@testing-library/react-native';
import { Pressable } from 'react-native';

import { renderThemed, styleOf } from '../test-utils';
import { useFocusRing } from './useFocusRing';

function Probe() {
  const ring = useFocusRing();
  return (
    <Pressable testID="probe" onFocus={ring.onFocus} onBlur={ring.onBlur} style={ring.style} />
  );
}

const ring = () => styleOf(screen.getByTestId('probe')).outlineStyle;
const focusFrom = (target?: object) => fireEvent(screen.getByTestId('probe'), 'focus', { target });

describe('useFocusRing', () => {
  it('en la web se ve al llegar con el teclado y no al pulsar con el ratón', async () => {
    await renderThemed(<Probe />);

    await focusFrom({ matches: () => false });
    expect(ring()).toBeUndefined();

    await focusFrom({ matches: (selector: string) => selector === ':focus-visible' });
    expect(ring()).toBe('solid');

    await fireEvent(screen.getByTestId('probe'), 'blur');
    expect(ring()).toBeUndefined();
  });

  it('fuera de la web se ve siempre que el control tiene el foco', async () => {
    await renderThemed(<Probe />);

    await focusFrom();

    expect(ring()).toBe('solid');
  });
});
