// swipeui:island-core@1.0.0
import { Alert } from 'react-native';
import { standIn } from '@/components/swipeui/lib/island-stand-in';

/**
 * Whether one of React Native's alerts is up. On iOS an alert has a window of its own, above the app's. In
 * a build whose screens have the status bar iOS asks that window about it, so the bar is back for as long
 * as the alert is there. Nothing tells the app, so this stands in front of the one function that every
 * alert of iOS goes through, hears of it, and passes everything on.
 */

/** What an alert is given to answer with: its buttons, one function, or nothing. */
type Answer = Parameters<typeof Alert.prompt>[2];
type Press = (...said: unknown[]) => unknown;

/** The alerts that are up, each with the time it was asked for. */
const alerts = new Set<{ at: number }>();
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((listener) => listener());

/** Nobody answers an alert within this time, in milliseconds. A second tap on a button takes less. */
const ANSWER_TAKES = 500;

/** Whether an alert is up now. */
export const alertIsUp = () => alerts.size > 0;

/** The same answer, and `answered` is called once it has been given. */
function heard(answer: Answer, answered: () => void): Answer {
  const after =
    (press: unknown) =>
    (...said: unknown[]) => {
      try {
        // First the app's own, which may ask the next question. What is no function React Native passes
        // over: an empty list of buttons, or an `onPress` of `saved && close`.
        return typeof press === 'function' ? (press as Press)(...said) : undefined;
      } finally {
        answered();
      }
    };
  // An alert without buttons gets iOS's own, in the person's language, and that takes a function.
  if (!Array.isArray(answer) || answer.length === 0) return after(answer);
  return answer.map((button) => ({ ...button, onPress: after(button.onPress) }));
}

const prompts = standIn(Alert, 'prompt', (passOn) => (title, message, answer, ...rest) => {
  const alert = { at: Date.now() };
  const answered = () => {
    if (alerts.delete(alert)) tell();
  };
  alerts.add(alert);
  tell();
  try {
    passOn(title, message, heard(answer, answered), ...rest);
  } catch (error) {
    answered();
    throw error;
  }
});

/** Calls `listener` whenever an alert comes or goes, until what this returns is called. */
export function watchAlerts(listener: () => void): () => void {
  prompts.stand();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) prompts.leave();
  };
}

/**
 * A finger is on the app, so no alert lies over it. This is the only sign that iOS's own "Cancel" was
 * pressed, which it gives a question for a text that brings no buttons: nobody hears of that one.
 */
export function touchedApp() {
  const before = alerts.size;
  const now = Date.now();
  for (const alert of alerts) if (now - alert.at > ANSWER_TAKES) alerts.delete(alert);
  if (alerts.size < before) tell();
}
