import { createContext, type ReactNode, useContext, useState } from 'react';
import { createMemoryRouter, type InitialEntry, RouterProvider } from 'react-router';

const Children = createContext<ReactNode>(null);

function CurrentChildren() {
  return useContext(Children);
}

/** MemoryRouter for a screen that uses useBlocker, which asks for a data router */
export function DataMemoryRouter(props: {
  children: ReactNode;
  initialEntries?: InitialEntry[];
  initialIndex?: number;
}) {
  const [router] = useState(() =>
    createMemoryRouter([{ element: <CurrentChildren />, path: '*' }], {
      initialEntries: props.initialEntries,
      initialIndex: props.initialIndex,
    }),
  );

  return (
    <Children value={props.children}>
      <RouterProvider router={router} />
    </Children>
  );
}
