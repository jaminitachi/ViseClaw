// Plugin entry — re-exports the registration from src/index.ts so the
// OpenClaw loader can find a root entry per the conventions in tavily/ollama/litellm/etc.
export { default } from "./src/index.js";
