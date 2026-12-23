import type { ShellPort } from "../../../usecase/port/outbound/shell-port/shell-port.ts";
import type { ShellSession } from "../../../usecase/port/outbound/shell-port/shell-session.ts";
import { PowershellSession } from "./powershell-session.ts";

export class PowershellGateway implements ShellPort {
  constructor(private readonly projectFolder: string) {}

  open(): ShellSession {
    return new PowershellSession(this.projectFolder);
  }
}
