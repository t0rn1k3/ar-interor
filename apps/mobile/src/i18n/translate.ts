import type { Messages } from './en';

export type TranslateVars = Record<string, string | number>;

type NestedValue = string | { [key: string]: NestedValue };

const lookup = (messages: Messages, key: string): string | null => {
  let current: NestedValue = messages as unknown as NestedValue;
  for (const part of key.split('.')) {
    if (typeof current !== 'object' || current === null || !(part in current)) {
      return null;
    }
    current = current[part];
  }
  return typeof current === 'string' ? current : null;
};

export const interpolate = (template: string, vars?: TranslateVars): string => {
  if (vars === undefined) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    vars[name] === undefined ? match : String(vars[name]),
  );
};

export const translate = (messages: Messages, key: string, vars?: TranslateVars): string =>
  interpolate(lookup(messages, key) ?? key, vars);
