import { readFile } from 'node:fs/promises';
import ts from 'typescript';

export async function loadTestModule(url) {
  const source = await readFile(url, 'utf8');
  let { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
  });
  const imports = [...outputText.matchAll(/from ['"](\.\.?\/[^'"]+)['"]/g)];
  for (const match of imports) {
    const dependency = await loadTestModule(new URL(`${match[1]}.ts`, url));
    outputText = outputText.replace(match[1], dependency.url);
  }
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`;
  return { exports: await import(moduleUrl), url: moduleUrl };
}
