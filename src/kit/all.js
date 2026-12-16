// Every kit tool's code and page text at once: for the server's prerender and check.mjs only (the browser
// loads one section at a time through registry.js).
import { TOOLS as finance } from './finance.js';
import { TOOLS as calc } from './calculators.js';
import { TOOLS as util } from './utilities.js';

export const KIT_DEFS = { ...finance, ...calc, ...util };
