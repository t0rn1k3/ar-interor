import type { Messages } from './en';
import { interpolate, type TranslateVars } from './translate';

const EXACT: Record<string, keyof Messages['errors']> = {
  'Could not load the catalog.': 'loadCatalog',
  'Could not load AI credits.': 'loadCredits',
  'Could not load the last room scan.': 'loadLastScan',
  'Could not save the room scan.': 'saveScan',
  'Could not generate a bundle.': 'generateBundle',
  'Could not place the order.': 'placeOrder',
  'You have no AI credits left.': 'noCredits',
  'Could not reach the AI designer. Try again.': 'aiUnreachable',
  'The AI designer returned an unexpected response.': 'aiUnexpected',
  'The order was saved but came back in an unexpected shape.': 'orderShape',
  'The room scan was saved but came back in an unexpected shape.': 'scanShape',
  'Supabase is not configured.': 'supabaseMissing',
  'Room measuring is not set up: the AI worker URL is empty.': 'measureUnset',
  'Measuring is taking too long. Please try again.': 'measureTimeout',
  'The room could not be measured. Please try again.': 'measureFailed',
  'Could not reach the measuring service. Start the AI worker on the laptop and keep the phone on the same Wi-Fi.':
    'measureUnreachable',
  'Measuring was cancelled.': 'measureCancelled',
  'Finding walls is not set up: the AI worker URL is empty.': 'wallsUnset',
  'Finding the walls took too long. Please try again.': 'wallsTimeout',
  'Could not reach the wall-finding service. Start the AI worker on the laptop and keep the phone on the same Wi-Fi.':
    'wallsUnreachable',
  'The wall-finding service sent an answer the app could not read.': 'wallsUnreadable',
  'Could not find the walls in this photo.': 'findWallsPhoto',
};

const PREFIXES: readonly { prefix: string; key: keyof Messages['errors'] }[] = [
  { prefix: 'Could not load categories: ', key: 'loadCategories' },
  { prefix: 'Could not load products: ', key: 'loadProducts' },
  { prefix: 'Could not load AI credits: ', key: 'loadCreditsDetail' },
  { prefix: 'Could not place the order: ', key: 'placeOrderDetail' },
  { prefix: 'Could not save the room scan: ', key: 'saveScanDetail' },
  { prefix: 'Could not load the latest room scan: ', key: 'loadLatestScan' },
  { prefix: 'Could not sign in the development user: ', key: 'signIn' },
];

const STATUS_PATTERNS: readonly { pattern: RegExp; key: keyof Messages['errors'] }[] = [
  { pattern: /^The measuring service answered with an error \((\d+)\)\.$/, key: 'measureHttp' },
  { pattern: /^The wall-finding service answered with an error \((\d+)\)\.$/, key: 'wallsHttp' },
];

export const translateError = (messages: Messages, message: string): string => {
  const exact = EXACT[message];
  if (exact !== undefined) {
    return messages.errors[exact];
  }

  for (const { prefix, key } of PREFIXES) {
    if (message.startsWith(prefix)) {
      return interpolate(messages.errors[key], { detail: message.slice(prefix.length) });
    }
  }

  for (const { pattern, key } of STATUS_PATTERNS) {
    const match = pattern.exec(message);
    if (match !== null) {
      const vars: TranslateVars = { status: match[1] ?? '' };
      return interpolate(messages.errors[key], vars);
    }
  }

  return message;
};
