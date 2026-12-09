/**
 * The label of a quick access button with an icon, left to screen readers in the desktop header:
 * the container stops growing at 86rem (--fondation-container-max-width), and once the labels
 * show, the operator logo of the secretariat general gets squeezed whatever the screen width.
 * The button carries its label as a title for sighted users, the way the DSFR labels an icon-only
 * button. react-dsfr renders the quick accesses a second time in the mobile menu, which keeps its labels.
 * @warning String.raw keeps the class the same in the source Tailwind scans and at runtime: `\_` is an underscore in a Tailwind selector
 */
export const QUICK_ACCESS_LABEL_CLASS_NAME = String.raw`in-[.fr-header\_\_tools-links]:sr-only`;
