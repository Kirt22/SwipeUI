// swipeui:state-button@1.1.1
import { useEffect, useRef, useState } from 'react';
import { useAsyncAction } from '@/components/swipeui/hooks/use-async-action';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import type { StateButtonProps, StateButtonState } from '@/components/swipeui/ui/state-button';

type Transition = { from: StateButtonState; to: StateButtonState; optimistic: boolean };
type Options = Pick<
  StateButtonProps,
  | 'states'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'onTransition'
  | 'onError'
  | 'optimistic'
  | 'minPending'
  | 'failureDuration'
  | 'confirmWindow'
  | 'retryOnPress'
  | 'disabled'
>;

/** Explicit graph transitions, with synchronous press guards and latest-run async settlement. */
export function useStateButton({
  states,
  value,
  defaultValue,
  onValueChange,
  onTransition,
  onError,
  optimistic = false,
  minPending = 450,
  failureDuration = 1800,
  confirmWindow = 3000,
  retryOnPress = true,
  disabled = false,
}: Options) {
  if (!states.length || new Set(states.map((state) => state.value)).size !== states.length)
    throw new RangeError('StateButton requires a nonempty graph with unique values.');
  const graph = new Map(states.map((state) => [state.value, state]));
  for (const state of states) {
    if (state.next !== undefined && !graph.has(state.next))
      throw new RangeError(`StateButton next value "${state.next}" is missing.`);
    if (
      state.after !== undefined &&
      (!Number.isFinite(state.after) || state.after < 0 || state.next === undefined)
    )
      throw new RangeError(
        'StateButton after requires a next value and non-negative milliseconds.',
      );
  }
  for (const duration of [failureDuration, confirmWindow])
    if (!Number.isFinite(duration) || duration < 0)
      throw new RangeError('StateButton durations must be finite and non-negative.');
  const [current, setCurrent] = useControllableState({
    value,
    defaultValue: defaultValue ?? states[0]?.value ?? '',
    onChange: onValueChange,
  });
  const state = graph.get(current);
  if (!state) throw new RangeError(`StateButton value "${current}" is missing.`);
  const expected = useRef<string | undefined>(undefined);
  const changeCurrent = (next: string) => {
    expected.current = next;
    setCurrent(next);
  };
  const change = useRef(changeCurrent);
  useEffect(() => {
    change.current = changeCurrent;
  });
  const [armed, setArmed] = useState<string>();
  const active = useRef<Transition | undefined>(undefined);
  const [transition, setTransition] = useState<Transition>();
  const failed = useRef<Transition | undefined>(undefined);
  const action = useAsyncAction(
    async (run: Transition) => {
      await onTransition?.(run.to.value, run.from.value);
    },
    {
      minPending,
      onSuccess: () => {
        const run = active.current;
        active.current = undefined;
        if (run && !run.optimistic) change.current(run.to.value);
      },
      onError: (error) => {
        const run = active.current;
        active.current = undefined;
        failed.current = run;
        onError?.(error);
      },
    },
  );
  const { reset, status } = action;
  // A caller-directed change invalidates work for the old state. Optimistic echoes are ours.
  const previous = useRef(current);
  useEffect(() => {
    if (previous.current === current) return;
    previous.current = current;
    setArmed(undefined);
    if (expected.current !== current) {
      active.current = undefined;
      failed.current = undefined;
      setTransition(undefined);
      reset();
    }
    expected.current = undefined;
  }, [current, reset]);
  // Even a synchronously thrown handler can settle before React commits the optimistic
  // value. Roll back after that commit, using the latest controllable setter (not its
  // source-state closure, which would treat restoring the source as a no-op).
  useEffect(() => {
    if (action.status === 'error' && failed.current?.optimistic)
      change.current(failed.current.from.value);
  }, [action.status]);
  useEffect(() => {
    if (armed === undefined) return;
    const timer = setTimeout(() => setArmed(undefined), confirmWindow);
    return () => clearTimeout(timer);
  }, [armed, confirmWindow]);
  useEffect(() => {
    if (status !== 'error') return;
    const timer = setTimeout(() => {
      failed.current = undefined;
      setTransition(undefined);
      reset();
    }, failureDuration);
    return () => clearTimeout(timer);
  }, [status, reset, failureDuration]);
  // `after` is presentation-only advancement: it does not run work or require confirmation.
  // Depend on primitives, not freshly constructed caller graph objects, so rerenders don't restart it.
  const after = state.after,
    next = state.next;
  useEffect(() => {
    if (
      disabled ||
      armed !== undefined ||
      action.status === 'pending' ||
      action.status === 'error' ||
      after === undefined ||
      next === undefined
    )
      return;
    const timer = setTimeout(() => change.current(next), after);
    return () => clearTimeout(timer);
  }, [after, next, current, disabled, armed, action.status]);
  const start = (run: Transition) => {
    active.current = run;
    failed.current = undefined;
    setArmed(undefined);
    setTransition(run);
    if (run.optimistic) change.current(run.to.value);
    void action.run(run);
  };
  const press = () => {
    if (disabled || active.current) return;
    if (action.status === 'error') {
      if (retryOnPress && failed.current) start(failed.current);
      return;
    }
    const target = state.next !== undefined ? graph.get(state.next) : undefined;
    if (!target) return;
    if (state.confirm && armed !== current) {
      setArmed(current);
      return;
    }
    start({ from: state, to: target, optimistic });
  };
  return {
    state,
    current,
    transition,
    status: action.status,
    press,
    confirming: !disabled && Boolean(state.confirm) && armed === current,
    disabled:
      disabled ||
      action.status === 'pending' ||
      (action.status === 'error' ? !retryOnPress : state.next === undefined),
  };
}
