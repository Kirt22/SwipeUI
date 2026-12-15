/**
 * What a file in a buyer's app is, from its path. The architecture skill names
 * files by role (`*-screen.tsx`, `use-*.ts`, `*.store.ts`, `*.service.ts`), and
 * Expo Router keeps routes under `app/`, so the path is enough. Rules only apply
 * to the roles they are about, which keeps them precise.
 */
export type FileRole =
  | 'swipeui'
  | 'test'
  | 'layout'
  | 'route'
  | 'screen'
  | 'hook'
  | 'store'
  | 'service'
  | 'component'
  | 'module';

const SWIPEUI = /(^|\/)components\/swipeui\//;
const TEST = /\.(test|spec)\.[jt]sx?$|(^|\/)__tests__\/|\.d\.ts$|\.stories\.[jt]sx?$/;
/** Expo Router's routes folder at the project root: `app/` or `src/app/`. Paths are project-relative. */
const ROUTES = /^(?:src\/)?app\//;

export function classifyFile(file: string): FileRole {
  const path = file.split('\\').join('/');
  const name = path.slice(path.lastIndexOf('/') + 1);
  if (SWIPEUI.test(path)) return 'swipeui';
  if (TEST.test(path)) return 'test';
  if (ROUTES.test(path) && /\.[jt]sx?$/.test(name)) {
    return /^_layout\.[jt]sx?$/.test(name) ? 'layout' : 'route';
  }
  if (/-screen\.[jt]sx$/.test(name)) return 'screen';
  if (/^use-[a-z0-9-]+\.[jt]sx?$/.test(name)) return 'hook';
  if (/\.store\.[jt]s$/.test(name) || /(^|\/)stores?\/[^/]+\.[jt]s$/.test(path)) return 'store';
  if (
    /\.(service|repository|api)\.[jt]s$/.test(name) ||
    /(^|\/)(services|repositories|api)\/[^/]+\.[jt]sx?$/.test(path)
  )
    // The data layer, including a `.tsx` that provides repositories (`shared/api/repositories.tsx`).
    return 'service';
  if (/\.[jt]sx$/.test(name)) return 'component';
  return 'module';
}

/** Roles that render: their job is to show state and pass events on. */
export const VIEW_ROLES: ReadonlySet<FileRole> = new Set([
  'layout',
  'route',
  'screen',
  'component',
]);

/** Module specifiers that do I/O: service and repository modules and HTTP or backend clients. */
export const IO_MODULE =
  /(^|\/)(services?|repositor(y|ies))(\/|$)|\.(service|repository|api)$|^(axios|ky|ofetch|@supabase\/supabase-js|firebase\/firestore|firebase\/database|@react-native-firebase\/(firestore|database))$/;

/** Calls that reach the network directly. */
export function isNetworkCall(name: string) {
  return name === 'fetch' || /^axios(\.(get|post|put|patch|delete|request))?$/.test(name);
}
