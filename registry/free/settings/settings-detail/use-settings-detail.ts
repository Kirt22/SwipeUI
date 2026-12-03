// swipeui:settings-detail@2.0.0
import { useMemo } from 'react';
import {
  SETTINGS_MESSAGES,
  findSelectRow,
  isSettingsRowDisabled,
  useSettingsAdapter,
  useSettingsData,
  useSettingsValues,
} from '@/components/swipeui/settings/settings-core';
import type {
  SettingsAdapter,
  SettingsData,
  SettingsMessages,
  SettingsRow,
  SettingsValue,
  SettingsValues,
} from '@/components/swipeui/settings/settings-core';
import { useSettingsDestructive } from '@/components/swipeui/settings/settings-parts';
import { SAMPLE_SETTINGS_DATA } from '@/components/swipeui/settings/settings-sample';

/** State for Settings Detail: which page to draw, its values and destructive actions. */
export function useSettingsDetail({
  page,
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
  page: string;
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
  const sections = schema.pages?.[page]?.sections;
  const select = sections ? undefined : findSelectRow(schema, page);
  const title = schema.pages?.[page]?.title ?? select?.title ?? page;
  const destructive = useSettingsDestructive({
    adapter: io,
    confirm: confirmDestructive,
    haptics,
    onActionComplete,
    onActionError,
  });
  const disabledOf = (row: SettingsRow) => isSettingsRowDisabled(schema, row, store.values);
  return { schema, store, messages, sections, select, title, destructive, disabledOf };
}
