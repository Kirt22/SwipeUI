// swipeui:settings-grouped@2.0.0
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import {
  SETTINGS_MESSAGES,
  isSettingsRowDisabled,
  searchSettings,
  useSettingsAdapter,
  useSettingsData,
  useSettingsValues,
} from '@/components/swipeui/settings/settings-core';
import type {
  SettingsAdapter,
  SettingsData,
  SettingsMessages,
  SettingsRow,
  SettingsSearchResult,
  SettingsValue,
  SettingsValues,
} from '@/components/swipeui/settings/settings-core';
import { useSettingsDestructive } from '@/components/swipeui/settings/settings-parts';
import { SAMPLE_SETTINGS_DATA } from '@/components/swipeui/settings/settings-sample';

/** Search results grouped by the page they're on, in page order. */
export type SettingsResultGroup = { page: string; title: string; results: SettingsSearchResult[] };

/** State for Settings Grouped: values, search and the destructive-action confirmation. */
export function useSettingsGrouped({
  data,
  values,
  onChange,
  adapter,
  messages: overrides,
  confirmDestructive,
  haptics,
  onActionComplete,
  onActionError,
}: {
  data?: SettingsData;
  values?: SettingsValues;
  onChange?: (id: string, value: SettingsValue, values: SettingsValues) => void;
  adapter?: SettingsAdapter;
  messages?: Partial<SettingsMessages>;
  confirmDestructive: boolean;
  haptics: boolean;
  onActionComplete?: (id: string) => void;
  onActionError?: (error: unknown, id: string) => void;
}) {
  const schema = useSettingsData(data, SAMPLE_SETTINGS_DATA);
  const store = useSettingsValues(schema, values, onChange);
  const io = useSettingsAdapter(adapter);
  const messages = useMemo(() => ({ ...SETTINGS_MESSAGES, ...overrides }), [overrides]);
  const [query, setQuery] = useState('');
  const searching = query.trim().length > 0;
  const groups = useMemo(() => {
    const grouped: SettingsResultGroup[] = [];
    for (const result of searchSettings(schema, query)) {
      const group = grouped.find((entry) => entry.page === result.page);
      if (group) group.results.push(result);
      else grouped.push({ page: result.page, title: result.pageTitle, results: [result] });
    }
    // Keep the page order of the schema rather than the order of the best match.
    const order = ['root', ...Object.keys(schema.pages ?? {})];
    return grouped.sort((a, b) => order.indexOf(a.page) - order.indexOf(b.page));
  }, [schema, query]);
  const count = groups.reduce((total, group) => total + group.results.length, 0);

  useEffect(() => {
    if (!searching) return;
    // Screen readers hear how many rows match as the list changes.
    AccessibilityInfo.announceForAccessibility(
      count ? messages.results(count) : messages.noResults(query.trim()),
    );
  }, [count, messages, query, searching]);

  const destructive = useSettingsDestructive({
    adapter: io,
    confirm: confirmDestructive,
    haptics,
    onActionComplete,
    onActionError,
  });
  const disabledOf = (row: SettingsRow) => isSettingsRowDisabled(schema, row, store.values);

  return {
    schema,
    store,
    messages,
    query,
    setQuery,
    searching,
    groups,
    count,
    destructive,
    disabledOf,
  };
}
