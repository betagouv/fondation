export {};

declare global {
  interface Window {
    /** the API of the DSFR script that startReactDsfr loads, as react-dsfr's createModal uses it, for an element the script made a modal */
    dsfr?: (element: Element) => { modal: { conceal: (withhold?: boolean, preventFocus?: boolean) => void } };
  }
}

declare module '@codegouvfr/react-dsfr/link' {
  interface RegisterLink {
    Link: (typeof import('react-router'))['Link'];
  }
}
