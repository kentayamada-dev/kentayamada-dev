import type { OxfmtConfig } from "oxfmt";

import { jsoncOverride } from "../.github/oxfmt/jsonc-override.mts";

const config: OxfmtConfig = { overrides: [jsoncOverride], sortImports: true };

export default config;
