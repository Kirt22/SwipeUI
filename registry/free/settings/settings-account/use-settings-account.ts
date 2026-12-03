// swipeui:settings-account@2.0.0
import { useCallback, useMemo, useState } from 'react';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { useSettingsAdapter, useSettingsData } from '@/components/swipeui/settings/settings-core';
import type {
  SettingsAccount,
  SettingsAdapter,
  SettingsData,
  SettingsProfileDraft,
} from '@/components/swipeui/settings/settings-core';
import { SAMPLE_SETTINGS_DATA } from '@/components/swipeui/settings/settings-sample';

/** A plain email shape check before saving. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The account fields that edit in place. */
export type SettingsAccountField = 'name' | 'email';

const FALLBACK_ACCOUNT: SettingsAccount = { name: '', username: '', email: '' };

/** Saved profile, per-field saving and the delete sheet for Settings Account. */
export function useSettingsAccount({
  data,
  adapter,
  haptics,
  onSaved,
  onDeleted,
}: {
  data?: SettingsData;
  adapter?: SettingsAdapter;
  haptics: boolean;
  onSaved?: (profile: SettingsProfileDraft) => void;
  onDeleted?: () => void;
}) {
  const schema = useSettingsData(data, SAMPLE_SETTINGS_DATA);
  const account = schema.account ?? FALLBACK_ACCOUNT;
  const io = useSettingsAdapter(adapter);
  const feedback = useHaptics(haptics);
  const [saved, setSaved] = useState<SettingsProfileDraft>(() => ({
    name: account.name,
    username: account.username,
    email: account.email,
  }));
  const [deleteOpen, setDeleteOpen] = useState(false);

  /**
   * Saves one field through the adapter. Rejects on an empty name, an email without an address or
   * an adapter failure, so the inline edit stays open with its error.
   */
  const saveField = useCallback(
    async (field: SettingsAccountField, value: string) => {
      const next = value.trim();
      if (!next || (field === 'email' && !EMAIL_PATTERN.test(next))) {
        feedback.notification('error');
        throw new Error(`Invalid ${field}`);
      }
      const profile = { ...saved, [field]: next };
      try {
        await io.saveProfile(profile);
      } catch (error) {
        feedback.notification('error');
        throw error;
      }
      setSaved(profile);
      feedback.notification('success');
      onSaved?.(profile);
    },
    [feedback, io, onSaved, saved],
  );

  const deleteAccount = useCallback(async () => {
    await io.deleteAccount();
    setDeleteOpen(false);
    onDeleted?.();
  }, [io, onDeleted]);

  return useMemo(
    () => ({ account, saved, saveField, deleteOpen, setDeleteOpen, deleteAccount }),
    [account, saved, saveField, deleteOpen, deleteAccount],
  );
}
