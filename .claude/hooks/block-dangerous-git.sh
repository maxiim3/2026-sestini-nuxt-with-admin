#!/bin/bash
# Demande confirmation à l'utilisateur avant toute commande git risquée.

INPUT=$(cat)
COMMAND=$(echo "$INPUT" | jq -r '.tool_input.command')

DANGEROUS_PATTERNS=(
  # « git push », y compris « git -C dossier push »
  "git([[:space:]]+-[cC][[:space:]]+[^[:space:]]+)*[[:space:]]+push"
  "git reset --hard"
  "git clean -fd"
  "git clean -f"
  "git branch -D"
  "git checkout \."
  "git restore \."
  "push --force"
  "reset --hard"
)

for pattern in "${DANGEROUS_PATTERNS[@]}"; do
  if MATCH=$(echo "$COMMAND" | grep -oE "$pattern"); then
    jq -n --arg match "$(echo "$MATCH" | head -1)" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: "Commande git risquée (\($match)) : à confirmer par l\u0027utilisateur."}}'
    exit 0
  fi
done

exit 0
