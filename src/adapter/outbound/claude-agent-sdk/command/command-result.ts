import { CommandOutcomeKind } from "../../../../domain/command/command-outcome-kind.ts";
import type { CommandOutcome } from "../../../../domain/command/command-outcome.ts";

export interface CommandResult {
  text: string;
  fullOutputPath?: string;
  outcome: CommandOutcome;
}

interface ShellOutput {
  stdout?: string;
  stderr?: string;
  interrupted?: boolean;
  persistedOutputPath?: string;
  returnCodeInterpretation?: string;
}

const EXIT_CODE = /^(?:Error: )?Exit code (\d+)\n?/;

export function readCommandResult(output: unknown, content: unknown, isError: boolean): CommandResult {
  if (isError || typeof output !== "object" || output === null) {
    const text = typeof content === "string" ? content : "";
    const exitCode = EXIT_CODE.exec(text)?.[1];
    return exitCode === undefined
      ? { text: "", outcome: { kind: CommandOutcomeKind.Stopped } }
      : { text: text.replace(EXIT_CODE, ""), outcome: { kind: CommandOutcomeKind.Exited, exitCode: Number(exitCode) } };
  }
  const { stdout = "", stderr = "", interrupted, persistedOutputPath, returnCodeInterpretation } = output as ShellOutput;
  return {
    text: [stdout, stderr].filter((part) => part !== "").join("\n"),
    ...(persistedOutputPath ? { fullOutputPath: persistedOutputPath } : {}),
    outcome: interrupted
      ? { kind: CommandOutcomeKind.Stopped }
      : { kind: CommandOutcomeKind.Exited, exitCode: returnCodeInterpretation ? 1 : 0 },
  };
}
