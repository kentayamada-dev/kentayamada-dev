import { respond } from "./respond.ts";

const worker: ExportedHandler = { fetch: respond };

export default worker;

// 検証用の変更
// 再 push の検証
