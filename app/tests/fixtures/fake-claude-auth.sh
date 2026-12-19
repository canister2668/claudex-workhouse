#!/bin/sh
state="${FAKE_CLAUDE_STATE:?}"
mode_file="${FAKE_CLAUDE_MODE:?}"
if [ "$1" = "auth" ] && [ "$2" = "status" ]; then
  if [ -f "$state" ]; then
    printf '%s\n' '{"loggedIn":true,"authMethod":"claude.ai","apiProvider":"firstParty","email":"masked@example.com","subscriptionType":"max"}'
    exit 0
  else
    printf '%s\n' '{"loggedIn":false}'
    exit 1
  fi
fi
if [ "$1" = "auth" ] && [ "$2" = "logout" ]; then
  rm -f "$state"
  exit 0
fi
if [ "$1" = "auth" ] && [ "$2" = "login" ]; then
  mode=subscription
  [ "$3" = "--console" ] && mode=console
  [ "$3" = "--sso" ] && mode=sso
  printf '%s' "$mode" > "$mode_file"
  if [ "$mode" = "console" ]; then host=platform.claude.com; elif [ "$mode" = "subscription" ]; then host=claude.ai; else host=claude.com; fi
  printf 'If the browser did not open, visit: https://%s/oauth/authorize?attempt=fake\n' "$host"
  printf 'Paste code here if prompted > '
  IFS= read -r auth_code
  [ -n "$auth_code" ] || exit 2
  : > "$state"
  exit 0
fi
if [ "$1" = "setup-token" ]; then
  printf 'setup-token' > "$mode_file"
  printf 'Browser did not open? Use the url below to sign in:\n\nhttps://claude.ai/oauth/authorize?code=true&attempt=fake\n\n'
  printf 'Paste code here if prompted > '
  IFS= read -r auth_code
  [ -n "$auth_code" ] || exit 2
  token="${FAKE_CLAUDE_TOKEN:-sk-ant-oat01-FAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKEFAKE_abc-DEF1234567890ab12}"
  if [ -n "$FAKE_CLAUDE_NO_TOKEN" ]; then
    printf '\033[31mSomething went wrong\033[0m\n'
    exit 0
  fi
  # Hard-wrap the token at 40 columns the way a narrow terminal would.
  first=$(printf '%s' "$token" | cut -c1-40)
  rest=$(printf '%s' "$token" | cut -c41-)
  printf '\033[32m\342\234\223 Long-lived authentication token created successfully!\033[0m\n\n'
  printf 'Your OAuth token (valid for 1 year):\n\n\033[1m%s\n%s\033[0m\n\n' "$first" "$rest"
  printf "Store this token securely. You won't be able to see it again.\n\n"
  printf 'Use this token by setting: export CLAUDE_CODE_OAUTH_TOKEN=<token>\n'
  exit 0
fi
if [ "$1" = "-p" ]; then
  if [ -n "$FAKE_CLAUDE_PING_ENV" ]; then
    {
      printf 'api_key=%s\n' "${ANTHROPIC_API_KEY:+set}"
      printf 'auth_token=%s\n' "${ANTHROPIC_AUTH_TOKEN:+set}"
      printf 'scrub=%s\n' "$CLAUDE_CODE_SUBPROCESS_ENV_SCRUB"
      printf 'oauth_suffix=%s\n' "$(printf '%s' "$CLAUDE_CODE_OAUTH_TOKEN" | tail -c 4)"
    } > "$FAKE_CLAUDE_PING_ENV"
  fi
  if [ -n "$FAKE_CLAUDE_BAD_TOKEN" ]; then
    printf '%s\n' '{"type":"result","is_error":true,"result":"Failed to authenticate. API Error: 401 {\"type\":\"error\",\"error\":{\"type\":\"authentication_error\",\"message\":\"Invalid bearer token\"}}"}'
    exit 1
  fi
  printf '%s\n' '{"type":"result","subtype":"success","is_error":false,"result":"pong"}'
  exit 0
fi
exit 3
