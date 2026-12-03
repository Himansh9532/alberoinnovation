import { createContext } from "react";

/** True inside the signed-in AppShell; lets shared chrome (e.g. Footer) render its compact variant. */
export const WorkspaceContext = createContext(false);
