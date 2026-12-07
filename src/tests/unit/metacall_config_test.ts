import { describe, it, expect } from 'vitest';
import {
  buildJson,
  hasLoadableFiles,
  isRootMetacallConfig,
  nonEmptyConfigs,
} from '@/features/deployments/components/DeployWizard/metacallConfig';

describe('buildJson', () => {
  it('produces valid JSON that keeps file names with quotes, backslashes and control characters', () => {
    const files = ['src/say "hi".js', 'lib\\x.js', 'a\\b.js', 'dir\\new.js', 'tab\there.js'];
    const parsed = JSON.parse(buildJson('node', files));
    expect(parsed).toEqual({ language_id: 'node', path: '.', scripts: files });
  });

  it('keeps the existing 2-space layout', () => {
    expect(buildJson('py', ['main.py'])).toBe(
      '{\n  "language_id": "py",\n  "path": ".",\n  "scripts": [\n    "main.py"\n  ]\n}',
    );
  });

  it('renders an empty scripts array', () => {
    expect(buildJson('node', [])).toBe(
      '{\n  "language_id": "node",\n  "path": ".",\n  "scripts": []\n}',
    );
  });
});

describe('isRootMetacallConfig', () => {
  it('accepts metacall.json and metacall-<name>.json at the package root', () => {
    for (const path of [
      'metacall.json',
      'metacall-node.json',
      'metacall-0.json',
      'MetaCall.JSON',
    ]) {
      expect(isRootMetacallConfig(path)).toBe(true);
    }
  });

  it('rejects nested configs and other JSON files', () => {
    for (const path of ['src/metacall.json', 'metacall-.json', 'package.json', 'metacall.js']) {
      expect(isRootMetacallConfig(path)).toBe(false);
    }
  });
});

describe('nonEmptyConfigs', () => {
  it('drops configs without scripts and keeps the rest in order', () => {
    const configs = [
      { key: -1, languageId: 'node', files: ['index.js'] },
      { key: 1, languageId: 'node', files: [] },
      { key: 2, languageId: 'py', files: ['main.py'] },
    ];
    expect(nonEmptyConfigs(configs).map(c => c.key)).toEqual([-1, 2]);
  });
});

describe('hasLoadableFiles', () => {
  it('is true for a script or a root metacall config', () => {
    expect(hasLoadableFiles(['README.md', 'index.js'])).toBe(true);
    expect(hasLoadableFiles(['README.md', 'metacall.json'])).toBe(true);
  });

  it('is false for assets alone, including a nested config', () => {
    expect(hasLoadableFiles(['README.md', 'package.json', 'src/metacall.json'])).toBe(false);
    expect(hasLoadableFiles([])).toBe(false);
  });
});
