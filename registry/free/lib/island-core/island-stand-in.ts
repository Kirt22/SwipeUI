// swipeui:island-core@1.0.0
type Call = (...args: never[]) => unknown;

/**
 * Stands in front of a function that isn't the island's, such as `Alert.prompt`, to hear each time that it is
 * called. `instead` gives what runs in its place, and `passOn` is the function that stood there, on the
 * object it was called on.
 *
 *     const pushed = standIn(StatusBar, 'pushStackEntry', (passOn) => (props) => passOn(props));
 *     pushed.stand();
 *     pushed.leave();
 */
export function standIn<Name extends string, Owner extends Record<Name, Call>>(
  owner: Owner,
  name: Name,
  instead: (passOn: Owner[Name]) => Owner[Name],
) {
  let stands = false;
  // It stays known: somebody may have kept `ours` and call it later.
  let theirs = owner[name];
  const ours = function (this: unknown, ...args: never[]) {
    return instead(theirs.bind(this) as Owner[Name])(...args);
  } as Owner[Name];
  return {
    stand() {
      if (stands) return;
      if (owner[name] !== ours) theirs = owner[name];
      owner[name] = ours;
      stands = true;
    },
    /** Where somebody else stands in front of this one by now, it stays and only passes on. */
    leave() {
      if (!stands || owner[name] !== ours) return;
      owner[name] = theirs;
      stands = false;
    },
  };
}
