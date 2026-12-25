import type { FoundReport } from "./found-report.ts";

const MARK = "\u001e";

export function encodedShellScript(token: string): string {
  const script = `
[Console]::OutputEncoding = [Console]::InputEncoding = $OutputEncoding = [Text.UTF8Encoding]::new($false)
$ProgressPreference = 'SilentlyContinue'
if ($PSStyle) { $PSStyle.OutputRendering = 'PlainText' }
while ($null -ne ($unshrimpLine = [Console]::In.ReadLine())) {
  $unshrimpError = $Error[0]
  $unshrimpOk = $false
  $unshrimpText = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($unshrimpLine))
  try {
    $null = [ScriptBlock]::Create($unshrimpText)
    . ([ScriptBlock]::Create($unshrimpText + "\`n\`$unshrimpOk = \`$?")) | Out-Default
  } catch {
    $unshrimpCause = $_.Exception.InnerException
    if ($unshrimpCause -is [Management.Automation.ParseException]) { $unshrimpCause.Message | Out-Default } else { $_ | Out-Default }
  }
  $unshrimpExit = 1
  if ($unshrimpOk) { $unshrimpExit = 0 }
  elseif ($LASTEXITCODE -and [object]::ReferenceEquals($unshrimpError, $Error[0])) { $unshrimpExit = $LASTEXITCODE }
  $unshrimpReport = @{
    exitCode = $unshrimpExit
    folder = (Get-Location -PSProvider FileSystem).ProviderPath
    variables = [Environment]::GetEnvironmentVariables()
  } | ConvertTo-Json -Compress
  $unshrimpReport = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($unshrimpReport))
  [Console]::Out.Write([char]30 + '${token}' + $unshrimpReport + [char]30)
}
`;
  return Buffer.from(script, "utf16le").toString("base64");
}

export function encodeCommand(command: string): string {
  return `${Buffer.from(command).toString("base64")}\n`;
}

export function findEndReport(output: string, token: string): FoundReport {
  const start = output.indexOf(MARK);
  if (start < 0) {
    return { before: output, held: "" };
  }
  const opening = MARK + token;
  const rest = output.slice(start);
  if (!rest.startsWith(opening) && !opening.startsWith(rest)) {
    const { before, ...found } = findEndReport(output.slice(start + 1), token);
    return { before: output.slice(0, start + 1) + before, ...found };
  }
  const end = output.indexOf(MARK, start + 1);
  if (end < 0) {
    return { before: output.slice(0, start), held: rest };
  }
  return { before: output.slice(0, start), report: output.slice(start + opening.length, end), held: output.slice(end + 1) };
}
