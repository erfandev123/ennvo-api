import { handleApi } from "../lib/core.mjs";

export const config = { maxDuration: 60 };

export default async function handler(req, res) {
  return handleApi(req, res);
}
