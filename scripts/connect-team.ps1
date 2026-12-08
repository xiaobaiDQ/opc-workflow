param([string]$Library, [switch]$Apply)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
if (!$Library) {
    $Library = Join-Path $root 'orca-skill-library'
    if (!(Test-Path $Library)) { $Library = Join-Path (Split-Path $root) 'orca-skill-library' }
}
$libraryPath = (Resolve-Path $Library).Path
$cli = Join-Path $env:LOCALAPPDATA 'Programs/orca/resources/bin/orca.exe'
$bots = (& $cli bot list --json | ConvertFrom-Json).result.bots
if ($LASTEXITCODE -ne 0 -or !$bots) { throw 'Orca roster unavailable.' }
$routes = [ordered]@{
    'OPC总经理' = @('gm','to-tickets/SKILL.md','接管新的重复流程时，沿用 Lauren Tan 的交接方法：先用自己的话复述老板要的结果、现有人工步骤和需要人判断的例外；有影响结果的歧义先确认，再用一个真实样例验收，跑通后才推广。需求范围或优先级交产品经理；页面和交互方案交 UI/UX；经确认后派工程师实现，交独立审查官验收。通过 Orca 具名派单并核验回执。')
    '产品经理' = @('pm','prioritization-frameworks/SKILL.md','从用户问题、证据和约束明确 MVP 与范围外事项，交付用户可验证的验收条件；未确认的重试次数、禁用策略和收费等阈值标为建议，交 GM 确认并转派 UI/UX。')
    'UI/UX' = @('designer','ui-ux-pro-max/src/ui-ux-pro-max/SKILL.md','读取已确认需求和现有设计语言；交付主流程、加载/空/失败/成功状态、键盘与焦点行为及可操作样稿，回 GM。视觉实现参考 frontend-design/SKILL.md。')
    '架构师' = @('architect','codebase-design/SKILL.md','高影响方案写下取舍与回滚条件。陌生仓库可用 floorplan/skills/floorplan/SKILL.md 查入口和调用关系。')
    '后端工程师' = @('backend','diagnosing-bugs/SKILL.md','返工先区分可能根因；用 tdd/SKILL.md 留下同一用例的修前修后证据。')
    '前端工程师' = @('frontend','frontend-design/SKILL.md','沿用 UI/UX 已确认的状态、交互和设计规范；缺少影响交付的设计信息时向 GM 回报。')
    '独立审查官' = @('qa','verification-before-completion/SKILL.md','按用户实际入口独立验收；界面核对已确认的状态、键盘路径和失败恢复，回报直接证据。')
    '小伙计' = @('helper','verification-before-completion/SKILL.md','只读定位文件、测试和证据；将实际路径和核对结果回复派单人。')
}
$homes = @{}
foreach ($dir in Get-ChildItem (Join-Path $env:USERPROFILE '.orca/bots') -Directory) {
    $meta = Join-Path $dir.FullName 'bot.json'
    if (Test-Path $meta) { $id = (Get-Content -Raw -Encoding utf8 $meta | ConvertFrom-Json).id; if ($id -in $bots.id) { $homes[$id] = $dir.FullName } }
}
$plan = foreach ($name in $routes.Keys) {
    $bot = @($bots | Where-Object name -eq $name)
    if ($bot.Count -ne 1 -or !$homes.ContainsKey($bot[0].id)) { throw "Expected one active roster entry and home for $name" }
    $role,$skill,$job = $routes[$name]
    $rolePath = (Resolve-Path (Join-Path $root "roles/$role.md")).Path
    $skillPath = (Resolve-Path (Join-Path $libraryPath "upstream/$skill")).Path
    $homeDir = $homes[$bot[0].id]
    $soul = Join-Path $homeDir 'SOUL.md'
    $old = [IO.File]::ReadAllText($soul)
    $block = "<!-- OPC-zq:start -->`n## 岗位交接`n`n$job`n本岗说明：$rolePath`n技能入口：$skillPath`n只在任务匹配时读取。以目标项目的 AGENTS.md、任务卡和已确认范围为准。本人完成本岗职责，不启动内置子 Agent。跨岗请求和结果交 GM；忙则排队。`n<!-- OPC-zq:end -->"
    $pattern = '(?s)<!-- OPC-zq:start -->.*?<!-- OPC-zq:end -->'
    $updated = if ($old.Contains('<!-- OPC-zq:start -->')) {
        if ([regex]::Matches($old,$pattern).Count -ne 1) { throw "Invalid managed block: $name" }
        [regex]::Replace($old,$pattern,[Text.RegularExpressions.MatchEvaluator]{param($m) $block})
    } elseif ($old.Trim().Replace("`r","") -eq "# $name`n`nDescribe $name here: what it is for, how it talks, and what it must never do.") {
        "# $name`n`n$block`n"
    } else { $old.TrimEnd() + "`n`n" + $block + "`n" }
    $policy = Join-Path $homeDir 'opencode.json'
    if (Test-Path $policy) {
        $rules = (Get-Content -Raw -Encoding utf8 $policy | ConvertFrom-Json).policies
        if (!($rules | Where-Object { $_.action -eq 'tool.use' -and $_.resource -eq 'subagent:*' -and $_.effect -eq 'deny' })) { throw "Merge subagent deny into existing config: $name" }
    } elseif (Test-Path (Join-Path $homeDir 'opencode.jsonc')) { throw "Review existing JSONC for $name" }
    [pscustomobject]@{Name=$name; Soul=$soul; Old=$old; Updated=$updated; Policy=$policy}
}
foreach ($item in $plan) {
    if ($Apply) {
        if (!(Test-Path $item.Policy)) { [IO.File]::Copy((Join-Path $root 'opencode.json'),$item.Policy) }
        if ($item.Old -cne $item.Updated) { [IO.File]::WriteAllText($item.Soul,$item.Updated) }
        if ([IO.File]::ReadAllText($item.Soul) -cne $item.Updated) { throw "Read-back failed: $($item.Name)" }
    }
    [pscustomobject]@{Role=$item.Name;Changed=($item.Old -cne $item.Updated);Applied=[bool]$Apply}
}
