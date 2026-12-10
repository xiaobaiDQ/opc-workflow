# OPC 钩子公共函数（被 pre-commit / prepare-commit-msg / pre-rebase / pre-push 引用，本身不是钩子）。
opc_main() { git config opc.mainBranch || echo main; }
# 由分支名取任务号：backend/T-123-xxx → T-123（无任务号返回空）
opc_task_of() { echo "$1" | grep -oE '[TM]-[0-9]+' | head -n 1; }
# 读取某版本里该任务卡的状态：opc_card_status <rev> <T-XXX>
opc_card_status() {
  f=$(git -c core.quotepath=off ls-tree --name-only "$1" tasks/ 2>/dev/null | grep -E "^tasks/$2([^0-9][^/]*)?\.md$" | head -n 1)
  [ -n "$f" ] || return 0
  git show "$1:$f" 2>/dev/null | grep -oE '\*\*(当前)?状态\*\*[[:space:]]*(：|:)[[:space:]]*`?[A-Za-z]+' | head -n 1 | grep -oE '[A-Za-z]+$' | tr 'A-Z' 'a-z'
}
# 送审即冻结（AGENTS.md 第 3 节）：该版本的任务卡为 review 即冻结。紧急解冻须老板同意：OPC_UNFREEZE=1
opc_frozen() { [ -z "$OPC_UNFREEZE" ] && [ "$(opc_card_status "$1" "$2")" = review ]; }
