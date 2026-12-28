import { RequestTrace } from './request-trace.tsx';
import { StackInspection } from './stack-inspection.tsx';
import { ConsoleGuide } from './console-guide.tsx';
import { DiskFlowTrace } from './disk-flow-trace.tsx';
import { RuntimeArchitecture } from './runtime-architecture.tsx';
import { PrismExample } from './prism-example.tsx';
import ApiExplorer from './api-explorer.tsx';

// Shared by the static renderer and browser; deferred examples remain opt-in.
export const documentIslands = { PrismExample, RuntimeArchitecture, DiskFlowTrace, RequestTrace, StackInspection, ConsoleGuide, ApiExplorer };
