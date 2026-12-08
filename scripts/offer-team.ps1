param([switch]$Preview)
$ErrorActionPreference = 'Stop'
$templateRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$source = Get-Content (Join-Path $templateRoot 'docs/ORCA-BOTS.md') -Raw -Encoding UTF8
$roles = [ordered]@{ '2'='architect'; '3'='backend'; '4'='frontend'; '5'='helper'; '8'='pm'; '9'='qa'; '10'='designer' }
$members = foreach ($i in $roles.Keys) {
    $section = [regex]::Match($source, "(?m)^## $i\. ([^（\r\n]+)（[^\r\n]+\r?\n> ([^\r\n]+)")
    if (!$section.Success) { throw "Missing bot specification $i" }
    [pscustomobject]@{
        Name = if ($i -eq '10') { 'UI/UX' } else { $section.Groups[1].Value.Split('/')[0].Trim() }
        Purpose = $section.Groups[2].Value
        Role = $roles[$i]
        Agent = if ($i -eq '4') { 'dsh' } else { 'opencode' }
    }
}
if ($Preview) { $members; return }
$cli = Get-Command orca.cmd -ErrorAction SilentlyContinue
$command = if ($cli) { $cli.Source } else { Join-Path $env:LOCALAPPDATA 'Programs/orca/resources/bin/orca.cmd' }
$response = & $command bot list --json
if ($LASTEXITCODE) { throw 'Orca bot list failed' }
$listing = ($response -join "`n") | ConvertFrom-Json
if (!$listing.ok) { throw 'Orca runtime unavailable' }
foreach ($member in $members) {
    if ($member.Name -in @($listing.result.bots.name)) { continue }
    & $command bot create --offer --agent $member.Agent --name $member.Name --purpose $member.Purpose --does "Read roles/$($member.Role).md in the assigned OPC project. Template: $templateRoot" --reports 'OPC总经理'
    if ($LASTEXITCODE) { throw "Orca could not offer $($member.Name) in the current chat." }
}
