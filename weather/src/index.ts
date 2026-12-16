import { respond } from "./respond.ts";

const worker: ExportedHandler = { fetch: respond };

export default worker;
