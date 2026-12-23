import { createContext, useContext } from 'react';

// Vite can serve different ?t= versions of this module to the page and the
// lazy map. Share the context identity in development, never the demo records.
const contextKey = Symbol.for('grottocenter.topoPocContext');
export const TopoPocContext = import.meta.env.DEV
  ? (globalThis[contextKey] ??= createContext(null))
  : createContext(null);
export const useTopoPoc = () => useContext(TopoPocContext);
