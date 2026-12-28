import { isHoppinEnvironment, loadHoppinEnv } from "../packages/config/env";

const [mode, ...command] = process.argv.slice(2);
if (!isHoppinEnvironment(mode) || !command.length) {
  throw new Error("Usage: with-env <development|production> <command>");
}
loadHoppinEnv(mode);
const child = Bun.spawn(command, {
  env: process.env,
  stdin: "inherit",
  stdout: "inherit",
  stderr: "inherit",
});
process.exit(await child.exited);
