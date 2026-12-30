/**
 * Browser translation (Google Translate in Chrome) swaps the page's text nodes for <font> elements. React
 * still holds the old nodes, so putting an element before one, or removing one, throws NotFoundError and
 * the whole page becomes "This page couldn't load" (facebook/react#11538). A creator could not choose
 * where they film because of it (2026-12-30).
 *
 * Here such a call does the nearest thing that works. At worst a translated text stays where it was, or an
 * icon lands after it. Calls on nodes that are where React expects them are untouched.
 */
export function guardAgainstTranslation(proto: Node) {
  const insertBefore = proto.insertBefore;
  const removeChild = proto.removeChild;

  proto.insertBefore = function <T extends Node>(this: Node, node: T, before: Node | null): T {
    let ref = before;
    // Moved deeper inside this parent: go before the child that holds it. Gone: to the end.
    while (ref && ref.parentNode !== this) ref = ref.parentNode;
    return insertBefore.call(this, node, ref) as T;
  };

  proto.removeChild = function <T extends Node>(this: Node, child: T): T {
    const parent = child.parentNode;
    if (parent === this) return removeChild.call(this, child) as T;
    if (parent && this.contains(child)) removeChild.call(parent, child);
    return child;
  };
}
