/**
 * The label of a quick access button with an icon: under 1440px the header only holds on one line
 * with the icons, so the label is left to screen readers there. react-dsfr renders the quick
 * accesses a second time in the mobile menu, which keeps its labels.
 * @warning String.raw keeps the class the same in the source Tailwind scans and at runtime: `\_` is an underscore in a Tailwind selector
 */
export const QUICK_ACCESS_LABEL_CLASS_NAME = String.raw`max-[1440px]:in-[.fr-header\_\_tools-links]:sr-only`;
