// swipeui:phone-input@2.1.0
import { forwardRef, memo, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, Pressable as NativePressable, Platform, View } from 'react-native';
import {
  AsYouType,
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
} from 'libphonenumber-js/max';
import type { CountryCode } from 'libphonenumber-js/max';
import { TextField } from '@/components/swipeui/ui/text-field';
import type { TextFieldProps, TextFieldRef } from '@/components/swipeui/ui/text-field';
import { useField } from '@/components/swipeui/ui/field';
import { Popover } from '@/components/swipeui/overlay/popover';
import { Text } from '@/components/swipeui/ui/text';
import { useControllableState } from '@/components/swipeui/hooks/use-controllable-state';
import { useHaptics } from '@/components/swipeui/hooks/use-haptics';
import { cn } from '@/components/swipeui/lib/cn';
const COUNTRIES = getCountries();
/** Rows drawn on the first frame of the menu; the rest follow on the next frame. */
const FIRST_ROWS = 24;
/** English fallback for Hermes builds without Intl.DisplayNames. */
const COUNTRY_NAMES: Partial<Record<CountryCode, string>> = {
  AC: 'Ascension Island',
  AD: 'Andorra',
  AE: 'United Arab Emirates',
  AF: 'Afghanistan',
  AG: 'Antigua & Barbuda',
  AI: 'Anguilla',
  AL: 'Albania',
  AM: 'Armenia',
  AO: 'Angola',
  AR: 'Argentina',
  AS: 'American Samoa',
  AT: 'Austria',
  AU: 'Australia',
  AW: 'Aruba',
  AX: 'Åland Islands',
  AZ: 'Azerbaijan',
  BA: 'Bosnia & Herzegovina',
  BB: 'Barbados',
  BD: 'Bangladesh',
  BE: 'Belgium',
  BF: 'Burkina Faso',
  BG: 'Bulgaria',
  BH: 'Bahrain',
  BI: 'Burundi',
  BJ: 'Benin',
  BL: 'St. Barthélemy',
  BM: 'Bermuda',
  BN: 'Brunei',
  BO: 'Bolivia',
  BQ: 'Caribbean Netherlands',
  BR: 'Brazil',
  BS: 'Bahamas',
  BT: 'Bhutan',
  BW: 'Botswana',
  BY: 'Belarus',
  BZ: 'Belize',
  CA: 'Canada',
  CC: 'Cocos (Keeling) Islands',
  CD: 'Congo - Kinshasa',
  CF: 'Central African Republic',
  CG: 'Congo - Brazzaville',
  CH: 'Switzerland',
  CI: 'Côte d’Ivoire',
  CK: 'Cook Islands',
  CL: 'Chile',
  CM: 'Cameroon',
  CN: 'China',
  CO: 'Colombia',
  CR: 'Costa Rica',
  CU: 'Cuba',
  CV: 'Cape Verde',
  CW: 'Curaçao',
  CX: 'Christmas Island',
  CY: 'Cyprus',
  CZ: 'Czechia',
  DE: 'Germany',
  DJ: 'Djibouti',
  DK: 'Denmark',
  DM: 'Dominica',
  DO: 'Dominican Republic',
  DZ: 'Algeria',
  EC: 'Ecuador',
  EE: 'Estonia',
  EG: 'Egypt',
  EH: 'Western Sahara',
  ER: 'Eritrea',
  ES: 'Spain',
  ET: 'Ethiopia',
  FI: 'Finland',
  FJ: 'Fiji',
  FK: 'Falkland Islands',
  FM: 'Micronesia',
  FO: 'Faroe Islands',
  FR: 'France',
  GA: 'Gabon',
  GB: 'United Kingdom',
  GD: 'Grenada',
  GE: 'Georgia',
  GF: 'French Guiana',
  GG: 'Guernsey',
  GH: 'Ghana',
  GI: 'Gibraltar',
  GL: 'Greenland',
  GM: 'Gambia',
  GN: 'Guinea',
  GP: 'Guadeloupe',
  GQ: 'Equatorial Guinea',
  GR: 'Greece',
  GT: 'Guatemala',
  GU: 'Guam',
  GW: 'Guinea-Bissau',
  GY: 'Guyana',
  HK: 'Hong Kong SAR China',
  HN: 'Honduras',
  HR: 'Croatia',
  HT: 'Haiti',
  HU: 'Hungary',
  ID: 'Indonesia',
  IE: 'Ireland',
  IL: 'Israel',
  IM: 'Isle of Man',
  IN: 'India',
  IO: 'British Indian Ocean Territory',
  IQ: 'Iraq',
  IR: 'Iran',
  IS: 'Iceland',
  IT: 'Italy',
  JE: 'Jersey',
  JM: 'Jamaica',
  JO: 'Jordan',
  JP: 'Japan',
  KE: 'Kenya',
  KG: 'Kyrgyzstan',
  KH: 'Cambodia',
  KI: 'Kiribati',
  KM: 'Comoros',
  KN: 'St. Kitts & Nevis',
  KP: 'North Korea',
  KR: 'South Korea',
  KW: 'Kuwait',
  KY: 'Cayman Islands',
  KZ: 'Kazakhstan',
  LA: 'Laos',
  LB: 'Lebanon',
  LC: 'St. Lucia',
  LI: 'Liechtenstein',
  LK: 'Sri Lanka',
  LR: 'Liberia',
  LS: 'Lesotho',
  LT: 'Lithuania',
  LU: 'Luxembourg',
  LV: 'Latvia',
  LY: 'Libya',
  MA: 'Morocco',
  MC: 'Monaco',
  MD: 'Moldova',
  ME: 'Montenegro',
  MF: 'St. Martin',
  MG: 'Madagascar',
  MH: 'Marshall Islands',
  MK: 'North Macedonia',
  ML: 'Mali',
  MM: 'Myanmar (Burma)',
  MN: 'Mongolia',
  MO: 'Macao SAR China',
  MP: 'Northern Mariana Islands',
  MQ: 'Martinique',
  MR: 'Mauritania',
  MS: 'Montserrat',
  MT: 'Malta',
  MU: 'Mauritius',
  MV: 'Maldives',
  MW: 'Malawi',
  MX: 'Mexico',
  MY: 'Malaysia',
  MZ: 'Mozambique',
  NA: 'Namibia',
  NC: 'New Caledonia',
  NE: 'Niger',
  NF: 'Norfolk Island',
  NG: 'Nigeria',
  NI: 'Nicaragua',
  NL: 'Netherlands',
  NO: 'Norway',
  NP: 'Nepal',
  NR: 'Nauru',
  NU: 'Niue',
  NZ: 'New Zealand',
  OM: 'Oman',
  PA: 'Panama',
  PE: 'Peru',
  PF: 'French Polynesia',
  PG: 'Papua New Guinea',
  PH: 'Philippines',
  PK: 'Pakistan',
  PL: 'Poland',
  PM: 'St. Pierre & Miquelon',
  PR: 'Puerto Rico',
  PS: 'Palestinian Territories',
  PT: 'Portugal',
  PW: 'Palau',
  PY: 'Paraguay',
  QA: 'Qatar',
  RE: 'Réunion',
  RO: 'Romania',
  RS: 'Serbia',
  RU: 'Russia',
  RW: 'Rwanda',
  SA: 'Saudi Arabia',
  SB: 'Solomon Islands',
  SC: 'Seychelles',
  SD: 'Sudan',
  SE: 'Sweden',
  SG: 'Singapore',
  SH: 'St. Helena',
  SI: 'Slovenia',
  SJ: 'Svalbard & Jan Mayen',
  SK: 'Slovakia',
  SL: 'Sierra Leone',
  SM: 'San Marino',
  SN: 'Senegal',
  SO: 'Somalia',
  SR: 'Suriname',
  SS: 'South Sudan',
  ST: 'São Tomé & Príncipe',
  SV: 'El Salvador',
  SX: 'Sint Maarten',
  SY: 'Syria',
  SZ: 'Eswatini',
  TA: 'Tristan da Cunha',
  TC: 'Turks & Caicos Islands',
  TD: 'Chad',
  TG: 'Togo',
  TH: 'Thailand',
  TJ: 'Tajikistan',
  TK: 'Tokelau',
  TL: 'Timor-Leste',
  TM: 'Turkmenistan',
  TN: 'Tunisia',
  TO: 'Tonga',
  TR: 'Türkiye',
  TT: 'Trinidad & Tobago',
  TV: 'Tuvalu',
  TW: 'Taiwan',
  TZ: 'Tanzania',
  UA: 'Ukraine',
  UG: 'Uganda',
  US: 'United States',
  UY: 'Uruguay',
  UZ: 'Uzbekistan',
  VA: 'Vatican City',
  VC: 'St. Vincent & Grenadines',
  VE: 'Venezuela',
  VG: 'British Virgin Islands',
  VI: 'U.S. Virgin Islands',
  VN: 'Vietnam',
  VU: 'Vanuatu',
  WF: 'Wallis & Futuna',
  WS: 'Samoa',
  XK: 'Kosovo',
  YE: 'Yemen',
  YT: 'Mayotte',
  ZA: 'South Africa',
  ZM: 'Zambia',
  ZW: 'Zimbabwe',
};

type CountryEntry = { code: CountryCode; name: string; callingCode: string; search: string };

/** Sorted country entries, built once per locale and country list rather than on every render. */
const entryCache = new Map<string, readonly CountryEntry[]>();
function countryEntries(countries: readonly CountryCode[], locale?: string) {
  const key = `${locale ?? ''}|${countries.join(',')}`;
  const cached = entryCache.get(key);
  if (cached) return cached;
  const names =
    typeof Intl.DisplayNames === 'function'
      ? new Intl.DisplayNames(locale, { type: 'region' })
      : undefined;
  // One collator is far quicker than localeCompare per pair on Hermes.
  const collator = new Intl.Collator(locale);
  const entries = countries
    .map((code) => {
      const name = names?.of(code) ?? COUNTRY_NAMES[code] ?? code;
      const callingCode = getCountryCallingCode(code);
      return {
        code,
        name,
        callingCode,
        search: `${name} ${code} +${callingCode}`.toLocaleLowerCase(locale),
      };
    })
    .sort((a, b) => collator.compare(a.name, b.name));
  entryCache.set(key, entries);
  return entries;
}

const flag = (code: CountryCode) =>
  String.fromCodePoint(...[...code].map((letter) => 127397 + letter.charCodeAt(0)));

/**
 * The menu's search and rows. It owns its query, so typing in it never re-renders the phone
 * field, and it draws a first screenful at once and the rest a frame later, so it opens without a
 * pause. Rows are plain pressables: hundreds of animated press effects are what made it slow.
 */
const CountryMenu = memo(function CountryMenu({
  countries,
  locale,
  selected,
  disabled,
  haptics,
  onPick,
}: {
  countries: readonly CountryCode[];
  locale?: string;
  selected: CountryCode;
  disabled: boolean;
  haptics: boolean;
  onPick: (code: CountryCode) => void;
}) {
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const feedback = useHaptics(haptics);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setAll(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  const entries = countryEntries(countries, locale);
  const needle = query.trim().toLocaleLowerCase(locale);
  const matches = needle ? entries.filter((item) => item.search.includes(needle)) : entries;
  const shown = all || needle ? matches : matches.slice(0, FIRST_ROWS);
  return (
    <>
      <TextField
        label="Find a country"
        placeholder="Country name or +code"
        value={query}
        onValueChange={setQuery}
        autoCapitalize="none"
        autoCorrect={false}
        clearable
      />
      {matches.length === 0 ? (
        <Text className="p-4 text-muted-foreground">No matching countries</Text>
      ) : null}
      {shown.map((item) => (
        <NativePressable
          key={item.code}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${item.name}, +${item.callingCode}`}
          accessibilityState={{ selected: item.code === selected, disabled }}
          className={cn(
            'min-h-11 flex-row items-center justify-between gap-3 rounded-control px-3 py-2',
            item.code === selected && 'bg-foreground/8',
          )}
          style={({ pressed }) => (pressed ? { opacity: 0.55 } : undefined)}
          onPress={() => {
            feedback.selection();
            onPick(item.code);
          }}
        >
          <Text className="min-w-0 flex-1" numberOfLines={1} ellipsizeMode="tail">
            {flag(item.code)} {item.name}
          </Text>
          <Text className="shrink-0 text-muted-foreground">+{item.callingCode}</Text>
        </NativePressable>
      ))}
    </>
  );
});

export type PhoneInputProps = Omit<
  TextFieldProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onChangeText' | 'prefix'
> & {
  /** E.164 text, or an empty string. Partial editing stays local. */
  value?: string;
  /** Initial E.164 text. @default '' */
  defaultValue?: string;
  /** Reports a possible-length E.164 number, or '' while incomplete. Not carrier verification. */
  onValueChange?: (value: string) => void;
  /** Country for national-number entry. @default 'US' */
  defaultCountry?: CountryCode;
  /** Countries offered in the picker. @default all metadata countries */
  countries?: readonly CountryCode[];
  /** Show a success check when the national number is valid. @default true */
  showValidCheck?: boolean;
  /** Enforce country length limits (India: ten national digits). @default true */
  limitLength?: boolean;
  /** Country-name locale. @default device locale */
  locale?: string;
  /** Reports an explicit country selection or international-number inference. */
  onCountryChange?: (country: CountryCode) => void;
};
/** Local international formatting, an accessible country sheet, and E.164 output. */
export const PhoneInput = forwardRef<TextFieldRef, PhoneInputProps>(function PhoneInput(
  {
    value,
    defaultValue = '',
    onValueChange,
    defaultCountry = 'US',
    countries = COUNTRIES,
    locale,
    onCountryChange,
    showValidCheck = true,
    limitLength = true,
    ...props
  },
  ref,
) {
  const [number, setNumber] = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  });
  const [country, setCountry] = useState<CountryCode>(
    () => parsePhoneNumberFromString(value ?? defaultValue)?.country ?? defaultCountry,
  );
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const input = useRef<TextFieldRef>(null);
  const field = useField();
  const disabled = Boolean(props.disabled || field?.disabled || props.editable === false);
  const names = useMemo(
    () =>
      typeof Intl.DisplayNames === 'function'
        ? new Intl.DisplayNames(locale, { type: 'region' })
        : undefined,
    [locale],
  );
  const autofill =
    props.autoComplete !== undefined || props.textContentType !== undefined
      ? {}
      : Platform.OS === 'ios'
        ? { textContentType: 'telephoneNumber' as const }
        : { autoComplete: 'tel' as const };
  const selected = !editing ? (parsePhoneNumberFromString(number)?.country ?? country) : country;
  function update(raw: string, selectedCountry = country) {
    let normalized = raw.normalize('NFKC').replace(/[^+0-9]/g, '');
    const inferred =
      parsePhoneNumberFromString(normalized, selectedCountry)?.country ?? selectedCountry;
    if (limitLength) {
      if (inferred === 'IN') {
        const international = normalized.startsWith('+91');
        normalized = international
          ? '+91' + normalized.slice(3).slice(0, 10)
          : normalized.slice(0, 10);
      }
      while (normalized && validatePhoneNumberLength(normalized, inferred) === 'TOO_LONG') {
        normalized = normalized.slice(0, -1);
      }
    }
    const formatted = new AsYouType(selectedCountry).input(normalized);
    const parsed = parsePhoneNumberFromString(formatted, selectedCountry);
    setDraft(
      normalized.startsWith('+') && parsed
        ? new AsYouType(parsed.country ?? selectedCountry).input(String(parsed.nationalNumber))
        : formatted,
    );
    setEditing(true);
    setInvalid(false);
    if (parsed?.country && parsed.country !== selectedCountry) {
      setCountry(parsed.country);
      onCountryChange?.(parsed.country);
    }
    setNumber(parsed?.isValid() ? parsed.number : '');
  }
  const current = editing || invalid ? draft : number;
  const digitLimit = useMemo(() => {
    if (selected === 'IN') return 10;
    let size = 1;
    while (size < 17 && validatePhoneNumberLength('9'.repeat(size + 1), selected) !== 'TOO_LONG')
      size++;
    return size;
  }, [selected]);
  const displayed =
    editing || invalid
      ? draft
      : new AsYouType(selected).input(
          String(parsePhoneNumberFromString(number)?.nationalNumber ?? number),
        );
  const nationalDigits =
    parsePhoneNumberFromString(displayed, selected)?.nationalNumber ?? displayed.replace(/\D/g, '');
  const atLimit = nationalDigits.length >= digitLimit;

  const valid = Boolean(parsePhoneNumberFromString(current, selected)?.isValid());
  const pick = (code: CountryCode) => {
    const national =
      parsePhoneNumberFromString(current, selected)?.nationalNumber ?? draft.replace(/\D/g, '');
    setCountry(code);
    onCountryChange?.(code);
    update(national, code);
    setOpen(false);
  };
  return (
    <View>
      <TextField
        {...props}
        {...autofill}
        disabled={disabled}
        ref={(node) => {
          input.current = node;
          if (typeof ref === 'function') ref(node);
          else if (ref) ref.current = node;
        }}
        value={
          editing || invalid
            ? draft
            : new AsYouType(selected).input(
                String(parsePhoneNumberFromString(number)?.nationalNumber ?? number),
              )
        }
        maxLength={
          limitLength && atLimit
            ? Math.min(props.maxLength ?? Infinity, displayed.length)
            : props.maxLength
        }
        keyboardType={props.keyboardType ?? 'phone-pad'}
        autoCorrect={props.autoCorrect ?? false}
        status={props.status ?? (showValidCheck && valid ? 'valid' : 'idle')}
        error={props.error ?? (invalid ? 'Enter a complete phone number' : undefined)}
        prefix={
          <View className="flex-row items-center self-stretch gap-2">
            <Popover
              triggerLabel={`Choose country or region, ${names?.of(selected) ?? COUNTRY_NAMES[selected] ?? selected}`}
              title="Country or region"
              triggerClassName="min-h-0 min-w-11 flex-row items-center justify-center self-stretch py-0"
              className="self-stretch justify-center"
              trigger={
                <Text className="text-subheadline">
                  {flag(selected)} +{getCountryCallingCode(selected)}
                </Text>
              }
              open={open && !disabled}
              onOpenChange={(next) => {
                setOpen(next);
                if (next) Keyboard.dismiss();
              }}
              disabled={disabled}
              motion={props.motion}
              haptics={props.haptics !== false}
              showTitle={false}
              closeButton="screen-reader"
              density="comfortable"
              side="below"
              maxContentHeight={360}
              testID={props.testID ? `${props.testID}-country` : undefined}
            >
              {open && !disabled ? (
                // Mounted only while open: a fresh search each time, and no rows to rebuild
                // while the number is being typed.
                <CountryMenu
                  countries={countries}
                  locale={locale}
                  selected={selected}
                  disabled={disabled}
                  haptics={props.haptics !== false}
                  onPick={pick}
                />
              ) : null}
            </Popover>
            <View accessible={false} className="h-4 w-px bg-muted-foreground" />
          </View>
        }
        onFocus={(event) => {
          if (!editing && !invalid)
            setDraft(
              new AsYouType(selected).input(
                String(parsePhoneNumberFromString(number)?.nationalNumber ?? number),
              ),
            );
          setEditing(true);
          props.onFocus?.(event);
        }}
        onValueChange={(raw) => update(raw, selected)}
        onBlur={(event) => {
          const parsed = parsePhoneNumberFromString(draft, selected);
          setInvalid(Boolean(draft) && !parsed?.isValid());
          setEditing(false);
          props.onBlur?.(event);
        }}
      />
    </View>
  );
});
