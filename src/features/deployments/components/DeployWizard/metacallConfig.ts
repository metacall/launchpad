export interface McConfig {
  key: number;
  languageId: string;
  files: string[];
}

// Script extensions the wizard can load, by MetaCall language id
const EXT_MAP: Record<string, string> = {
  js: 'node',
  mjs: 'node',
  cjs: 'node',
  ts: 'ts',
  tsx: 'ts',
  py: 'py',
  pyw: 'py',
  rb: 'rb',
  rake: 'rb',
  lua: 'lua',
  cs: 'cs',
  r: 'rscript',
  wasm: 'wasm',
};

export function detectLanguage(file: string): string | undefined {
  const ext = file.split('.').pop()?.toLowerCase() ?? '';
  return EXT_MAP[ext];
}

export function buildJson(languageId: string, files: string[]): string {
  return JSON.stringify({ language_id: languageId, path: '.', scripts: files }, null, 2);
}

// A metacall.json or metacall-<name>.json at the package root, as written by users or by this wizard.
const ROOT_CONFIG = /^metacall(-[^/]+)?\.json$/i;

export function isRootMetacallConfig(path: string): boolean {
  return ROOT_CONFIG.test(path);
}

/** True when the selection gives MetaCall something to load: a script or a root config. */
export function hasLoadableFiles(paths: Iterable<string>): boolean {
  for (const path of paths) {
    if (detectLanguage(path) || isRootMetacallConfig(path)) return true;
  }
  return false;
}

/** Generated configs worth uploading: one with no scripts would load nothing. */
export function nonEmptyConfigs(configs: McConfig[]): McConfig[] {
  return configs.filter(cfg => cfg.files.length > 0);
}
