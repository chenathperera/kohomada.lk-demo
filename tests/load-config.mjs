import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import ts from 'typescript';

// The files in config/ are written for the bundler: this adds the file extension and removes the types.
registerHooks({
  resolve: (specifier, context, next) => next(/^\.\.?\/[^.]+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
  load: (url, context, next) => url.endsWith('.ts')
    ? { format: 'module', shortCircuit: true, source: ts.transpileModule(readFileSync(new URL(url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText }
    : next(url, context),
});
/** A file of config/ as the site uses it, such as load('names'). */
export const load = name => import(`../config/${name}.ts`);
