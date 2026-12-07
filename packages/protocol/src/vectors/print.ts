import { buildVectors } from "./build.ts";

const INDENT = 2;

console.log(JSON.stringify(await buildVectors(), null, INDENT));
