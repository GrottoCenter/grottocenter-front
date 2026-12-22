import { createContext, useContext } from 'react';

// Only the /ui/topo viewer provides this context, including its dialog portals.
export const TopoPocContext = createContext(null);
export const useTopoPoc = () => useContext(TopoPocContext);
