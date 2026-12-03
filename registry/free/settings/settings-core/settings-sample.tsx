// swipeui:settings-core@2.0.0
import type { SettingsData, SettingsSelectOption } from '@/components/swipeui/settings/settings-core';
import {
  settingsColorThemeRow,
  settingsThemeLabel,
  settingsThemeRow,
  settingsTimeRangeRow,
} from '@/components/swipeui/settings/settings-parts';

const LANGUAGES: readonly SettingsSelectOption[] = [
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'de', label: 'Deutsch' },
  { value: 'ja', label: '日本語' },
  { value: 'ar', label: 'العربية' },
];

/**
 * Sample settings for a consumer notes app, so every Settings screen works with no props: an
 * upgrade card, then Account, Personalisation, Privacy & Data, More, About & Legal, Community and
 * Support, and a Sign out button. Every row reaches its own place once. Copy it as a starting
 * point for your own schema.
 */
export const SAMPLE_SETTINGS_DATA: SettingsData = {
  title: 'Settings',
  promo: {
    title: 'Unlock Premium',
    message: 'One payment unlocks App lock, private previews and every future feature.',
    action: 'See plans',
    icon: 'crown',
  },
  upgrade: {
    title: 'Unlock Premium',
    message: 'App lock, private previews and every future feature, with one payment.',
    confirmLabel: 'See plans',
  },
  sections: [
    {
      id: 'account',
      title: 'Account',
      rows: [
        {
          id: 'manage-account',
          type: 'navigate',
          page: 'account',
          title: 'Manage account',
          subtitle: 'Email, subscription and deletion',
          icon: 'account',
          iconTint: '--color-chart-2',
          keywords: ['profile', 'name', 'username', 'email', 'subscription', 'plan', 'delete'],
        },
      ],
    },
    {
      id: 'personalisation',
      title: 'Personalisation',
      rows: [
        {
          id: 'appearance',
          type: 'navigate',
          page: 'appearance',
          title: 'Appearance',
          subtitle: 'Light, dark or your device’s setting',
          icon: 'palette',
          iconTint: '--color-chart-4',
          keywords: ['theme', 'dark mode', 'light mode'],
          swatch: '--color-primary',
          detail: (_values, { scheme }) => settingsThemeLabel(scheme),
        },
        {
          id: 'notifications-page',
          type: 'navigate',
          page: 'notifications',
          title: 'Notifications',
          subtitle: 'Reminders and quiet hours',
          icon: 'bell',
          iconTint: '--color-chart-1',
          keywords: ['alerts', 'sounds'],
          detail: (values) => (values.notifications === false ? 'Off' : 'On'),
        },
        {
          id: 'language',
          type: 'select',
          title: 'Language',
          subtitle: 'Choose the app language',
          icon: 'globe',
          iconTint: '--color-chart-3',
          options: LANGUAGES,
        },
      ],
    },
    {
      id: 'privacy-data',
      title: 'Privacy & Data',
      rows: [
        {
          id: 'app-lock',
          type: 'toggle',
          title: 'App lock',
          subtitle: 'Keep your notes private',
          icon: 'lock',
          iconTint: '--color-warning',
          keywords: ['face', 'passcode', 'security'],
          locked: true,
        },
        {
          id: 'hide-previews',
          type: 'toggle',
          title: 'Hide previews',
          subtitle: 'Blur notes in the app switcher',
          icon: 'eye-off',
          iconTint: '--color-chart-5',
          keywords: ['privacy', 'blur'],
          locked: true,
        },
        {
          id: 'export-page',
          type: 'navigate',
          page: 'export',
          title: 'Export data',
          subtitle: 'Download a copy of your notes',
          icon: 'export',
          iconTint: '--color-chart-3',
          keywords: ['backup', 'download', 'pdf', 'markdown'],
        },
      ],
    },
    {
      id: 'more',
      title: 'More',
      rows: [
        {
          id: 'widgets',
          type: 'link',
          title: 'Widgets',
          subtitle: 'See the widgets for your Home Screen',
          icon: 'widgets',
          iconTint: '--color-chart-2',
          keywords: ['home screen'],
        },
        {
          id: 'haptics',
          type: 'toggle',
          title: 'Haptics',
          subtitle: 'Feel touch feedback for actions',
          icon: 'haptics',
          iconTint: '--color-chart-1',
          keywords: ['vibration'],
          defaultValue: true,
        },
      ],
    },
    {
      id: 'about-legal',
      title: 'About & Legal',
      rows: [
        {
          id: 'privacy-policy',
          type: 'link',
          title: 'Privacy Policy',
          subtitle: 'How we handle your data',
          icon: 'document-shield',
          iconTint: '--color-chart-2',
          href: 'https://example.com/privacy',
          external: true,
        },
        {
          id: 'terms',
          type: 'link',
          title: 'Terms of Service',
          subtitle: 'Rules for using the app',
          icon: 'document',
          iconTint: '--color-chart-3',
          href: 'https://example.com/terms',
          external: true,
        },
        {
          id: 'privacy-choices-page',
          type: 'navigate',
          page: 'privacy-choices',
          title: 'Privacy Choices',
          subtitle: 'Manage your privacy preferences',
          icon: 'sliders',
          iconTint: '--color-chart-5',
          keywords: ['tracking', 'analytics', 'crash'],
        },
        {
          id: 'credits',
          type: 'link',
          title: 'Credits',
          subtitle: 'People and tools behind the app',
          icon: 'heart',
          iconTint: '--color-destructive',
          keywords: ['licences', 'open source'],
        },
      ],
    },
    {
      id: 'community',
      title: 'Community',
      rows: [
        {
          id: 'follow',
          type: 'link',
          title: 'Follow us',
          subtitle: 'News and tips from the team',
          icon: 'megaphone',
          iconTint: '--color-chart-4',
          href: 'https://example.com/follow',
          external: true,
          keywords: ['social'],
        },
        {
          id: 'rate',
          type: 'link',
          title: 'Rate the app',
          subtitle: 'Tell others what you think',
          icon: 'star',
          iconTint: '--color-warning',
          href: 'https://example.com/rate',
          external: true,
          keywords: ['review', 'store'],
        },
      ],
    },
    {
      id: 'support',
      title: 'Support',
      rows: [
        {
          id: 'help-center',
          type: 'link',
          title: 'Help Center',
          subtitle: 'Find help or raise a support ticket',
          icon: 'lifebuoy',
          iconTint: '--color-chart-2',
          href: 'https://example.com/help',
          external: true,
          keywords: ['help', 'contact', 'faq'],
        },
      ],
    },
    {
      id: 'session',
      rows: [
        {
          id: 'sign-out',
          type: 'destructive',
          presentation: 'button',
          title: 'Sign out',
          icon: 'logout',
          iconTint: '--color-destructive',
          confirm: {
            title: 'Sign out?',
            message: 'Your notes stay on this device until you sign in again.',
            confirmLabel: 'Sign out',
          },
        },
      ],
    },
  ],
  caption: 'Version 2.4.0 (318)',
  pages: {
    appearance: {
      title: 'Appearance',
      sections: [
        { id: 'mode', title: 'Mode', rows: [settingsThemeRow()] },
        { id: 'colors', title: 'Theme', rows: [settingsColorThemeRow()] },
      ],
    },
    notifications: {
      title: 'Notifications',
      sections: [
        {
          id: 'master',
          rows: [
            {
              id: 'notifications',
              type: 'toggle',
              title: 'Allow notifications',
              subtitle: 'Banners, sounds and badges',
              icon: 'bell',
              iconTint: '--color-chart-1',
              defaultValue: true,
            },
          ],
        },
        {
          id: 'alerts',
          title: 'Alerts',
          rows: [
            {
              id: 'notify-reminders',
              type: 'toggle',
              title: 'Reminders',
              subtitle: 'At the time you set on a note',
              icon: 'clock',
              iconTint: '--color-chart-3',
              dependsOn: 'notifications',
              defaultValue: true,
            },
            {
              id: 'notify-shared',
              type: 'toggle',
              title: 'Shared notes',
              subtitle: 'When someone edits a note you share',
              icon: 'people',
              iconTint: '--color-chart-2',
              dependsOn: 'notifications',
              defaultValue: true,
            },
            {
              id: 'notify-sound',
              type: 'select',
              title: 'Sound',
              icon: 'speaker',
              iconTint: '--color-chart-4',
              dependsOn: 'notifications',
              options: [
                { value: 'chime', label: 'Chime' },
                { value: 'pulse', label: 'Pulse' },
                { value: 'ripple', label: 'Ripple' },
                { value: 'none', label: 'None' },
              ],
            },
          ],
        },
        {
          id: 'quiet',
          title: 'Quiet hours',
          rows: [
            {
              id: 'quiet-hours',
              type: 'toggle',
              title: 'Quiet hours',
              subtitle: 'Silence alerts overnight',
              icon: 'moon',
              iconTint: '--color-chart-5',
              dependsOn: 'notifications',
              keywords: ['do not disturb', 'schedule'],
            },
            settingsTimeRangeRow({
              id: 'quiet-hours-range',
              title: 'Quiet hours schedule',
              dependsOn: 'quiet-hours',
              keywords: ['start time', 'end time'],
            }),
          ],
        },
      ],
    },
    export: {
      title: 'Export data',
      sections: [
        {
          id: 'format',
          rows: [
            {
              id: 'export-format',
              type: 'select',
              title: 'Format',
              icon: 'document',
              iconTint: '--color-chart-3',
              presentation: 'segmented',
              options: [
                { value: 'markdown', label: 'Markdown' },
                { value: 'pdf', label: 'PDF' },
                { value: 'text', label: 'Plain text' },
              ],
            },
            {
              id: 'export-images',
              type: 'toggle',
              title: 'Include images',
              subtitle: 'Makes the file larger',
              icon: 'image',
              iconTint: '--color-chart-4',
              defaultValue: true,
            },
          ],
        },
        {
          id: 'run',
          rows: [
            {
              id: 'export-now',
              type: 'action',
              presentation: 'download',
              title: 'Export',
              keywords: ['export now', 'download'],
              labels: { waiting: 'Preparing', downloading: 'Exporting', done: 'Exported' },
            },
          ],
        },
      ],
    },
    'privacy-choices': {
      title: 'Privacy Choices',
      sections: [
        {
          id: 'choices',
          rows: [
            {
              id: 'share-usage',
              type: 'toggle',
              title: 'Share usage data',
              subtitle: 'Help us improve the app',
              icon: 'chart',
              iconTint: '--color-chart-2',
            },
            {
              id: 'suggestions',
              type: 'toggle',
              title: 'Personalised suggestions',
              subtitle: 'Worked out on this device',
              icon: 'sparkles',
              iconTint: '--color-chart-4',
              keywords: ['recommendations'],
              defaultValue: true,
            },
            {
              id: 'crash-reports',
              type: 'toggle',
              title: 'Crash reports',
              subtitle: 'Send a report when something breaks',
              icon: 'bug',
              iconTint: '--color-chart-1',
              defaultValue: true,
            },
          ],
        },
      ],
    },
  },
  account: {
    name: 'Maya Ortiz',
    username: 'maya',
    email: 'maya@example.com',
    subscription: {
      plan: 'Plus',
      detail: 'Renews 12 Dec 2026',
      status: 'Active',
      usage: {
        label: 'Storage',
        limit: 50,
        unit: 'GB',
        segments: [
          { id: 'notes', label: 'Notes', value: 6 },
          { id: 'images', label: 'Images', value: 18 },
          { id: 'backups', label: 'Backups', value: 9 },
        ],
      },
    },
    deletes: [
      'Your profile and username',
      'All 240 notes and their images',
      'Your Plus subscription',
    ],
  },
};
