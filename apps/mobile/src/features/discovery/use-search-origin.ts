import { useMemo, useState } from 'react';

import { useMyHomes } from '../homes/use-homes';

/** La vivienda propia y publicada desde la que se busca: la elegida o, si no, la primera. */
export function useSearchOrigin() {
  const homes = useMyHomes();
  const [chosen, setChosen] = useState<string | null>(null);
  const published = useMemo(
    () => (homes.data ?? []).filter((home) => home.status === 'published'),
    [homes.data],
  );
  const homeId = published.find((home) => home.id === chosen)?.id ?? published[0]?.id;
  return { homes, published, homeId, choose: setChosen };
}

export type SearchOrigin = ReturnType<typeof useSearchOrigin>;
