import type { ShellCommand } from "../../../usecase/port/outbound/shell-port/shell-command.ts";
import type { ShellListener } from "../../../usecase/port/outbound/shell-port/shell-listener.ts";
import type { ShellSession } from "../../../usecase/port/outbound/shell-port/shell-session.ts";
import { PowershellProcess } from "./powershell-process.ts";
import type { ShellState } from "./shell-state.ts";

export class PowershellSession implements ShellSession {
  private readonly processes = new Set<PowershellProcess>();
  private state: ShellState;
  private current: PowershellProcess | undefined;

  constructor(private readonly projectFolder: string) {
    this.state = { folder: projectFolder, variables: process.env };
  }

  run(command: string, listener: ShellListener): ShellCommand {
    const shell = this.usableShell();
    let isInBackground = false;
    const onEnd: ShellListener["onEnd"] = (outcome) => {
      if (isInBackground || !shell.isUsable) {
        this.end(shell);
      }
      listener.onEnd(outcome);
    };
    shell.run(command, { onOutput: (text) => listener.onOutput(text), onEnd }, ({ folder, variables }) => {
      if (!isInBackground) {
        this.state = { folder, variables };
      }
    });
    return {
      stop: () => this.end(shell),
      moveToBackground: () => {
        isInBackground = true;
        this.current = undefined;
      },
    };
  }

  close(): void {
    for (const shell of [...this.processes]) {
      this.end(shell);
    }
  }

  private usableShell(): PowershellProcess {
    if (!this.current?.isUsable) {
      this.current = new PowershellProcess(this.state, this.projectFolder);
      this.processes.add(this.current);
    }
    return this.current;
  }

  private end(shell: PowershellProcess): void {
    this.processes.delete(shell);
    if (shell.isUsable) {
      shell.stop();
    }
  }
}
