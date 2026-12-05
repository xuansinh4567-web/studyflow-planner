import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = path.resolve(import.meta.dirname, '../src');

const LAYER_ORDER = ['contracts', 'domain', 'config', 'repos', 'services', 'routes'] as const;

function collectTsFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...collectTsFiles(full));
    else if (entry.name.endsWith('.ts')) files.push(full);
  }
  return files;
}

function extractRelativeImports(content: string): string[] {
  const matches = content.matchAll(/from\s+['"](\.[^'"]+)['"]/g);
  return Array.from(matches, (m) => m[1]);
}

describe('Architecture Layer Fitness Sensor', () => {
  it('enforces unidirectional dependencies: contracts -> domain -> config -> repos -> services -> routes', () => {
    const violations: string[] = [];

    for (const layer of LAYER_ORDER) {
      const layerIdx = LAYER_ORDER.indexOf(layer);
      const files = collectTsFiles(path.join(SRC_ROOT, layer));

      for (const file of files) {
        const content = fs.readFileSync(file, 'utf8');
        const imports = extractRelativeImports(content);

        for (const imp of imports) {
          const resolved = path.normalize(path.join(path.dirname(file), imp));
          const relFromSrc = path.relative(SRC_ROOT, resolved).replace(/\\/g, '/');
          const targetLayer = relFromSrc.split('/')[0] as (typeof LAYER_ORDER)[number];
          const targetIdx = LAYER_ORDER.indexOf(targetLayer);

          if (targetIdx > layerIdx) {
            violations.push(
              `${layer}/${path.basename(file)} imports ${targetLayer}/ (${imp}). Fix: keep dependencies flowing forward (${LAYER_ORDER.join(' -> ')}).`
            );
          }

          if (layer === 'routes' && (targetLayer === 'repos' || targetLayer === 'config')) {
            violations.push(
              `routes/${path.basename(file)} imported ${targetLayer}/ directly (${imp}). Fix: route through services/ instead.`
            );
          }

          if (layer === 'domain' && targetLayer !== 'contracts') {
            violations.push(
              `domain/${path.basename(file)} imported ${targetLayer}/ (${imp}). Fix: domain/ may only import from contracts/.`
            );
          }
        }
      }
    }

    expect(violations).toEqual([]);
  });
});
