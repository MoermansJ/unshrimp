export function encodedEndTreeScript(processId: number): string {
  const script = `
$ErrorActionPreference = 'Stop'
$created = @{}
$tree = [Collections.Generic.List[uint32]]::new()
do {
  $processes = @(([wmisearcher]'select ProcessId, ParentProcessId, CreationDate from Win32_Process').Get())
  $known = $tree.Count
  if ($known -eq 0) {
    foreach ($process in $processes) {
      if ($process.ProcessId -eq ${processId}) {
        $created[$process.ProcessId] = $process.CreationDate
        $tree.Add($process.ProcessId)
      }
    }
  }
  for ($index = 0; $index -lt $tree.Count; $index++) {
    $parent = $tree[$index]
    foreach ($process in $processes) {
      $isChild = $process.ParentProcessId -eq $parent -and $process.CreationDate -ge $created[$parent]
      if ($isChild -and -not $created.ContainsKey($process.ProcessId)) {
        $created[$process.ProcessId] = $process.CreationDate
        $tree.Add($process.ProcessId)
      }
    }
  }
  for ($index = $known; $index -lt $tree.Count; $index++) {
    try { [Diagnostics.Process]::GetProcessById($tree[$index]).Kill() } catch { }
  }
} while ($tree.Count -gt $known)
`;
  return Buffer.from(script, "utf16le").toString("base64");
}
