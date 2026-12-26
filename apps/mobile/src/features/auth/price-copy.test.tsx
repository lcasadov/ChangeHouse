import { screen } from '@testing-library/react-native';

import { renderThemed } from '../../test-utils';
import { SectionPlaceholder } from '../shell/SectionPlaceholder';
import { WelcomeScreen } from './WelcomeScreen';

// Lo que paga o recibe cada uno depende del acuerdo: la app promete el precio, no el coste del cambio
describe('Lo que la app promete antes de explorar', () => {
  it('la bienvenida habla de las fotos, el precio y el lugar', async () => {
    await renderThemed(<WelcomeScreen />);

    expect(
      screen.getByText(
        'Publica tu casa, descubre la de otras personas con sus fotos, su precio y dónde están.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/costar/)).toBeNull();
  });

  it('«Explorar» sin tarjetas también', async () => {
    await renderThemed(<SectionPlaceholder section="explore" icon="compass-outline" />);

    expect(screen.getByText(/con sus fotos, su precio y dónde están\.$/)).toBeTruthy();
    expect(screen.queryByText(/costar/)).toBeNull();
  });
});
