#!/usr/bin/env bash
# Who opened the games before they were counted, read from moslimleader.com's own nginx log.
#
#   bash ops/games.sh
#
# Read-only. From the day `GamePlayDay` starts, use /numbers?games instead: it counts players who
# started a level. This is an estimate for the days before it:
#   rahima  the game asks for its top scores each time its home screen opens (inside the site or on
#           aqtardesign.com), so every opening is in this log.
#   homat   asks for nothing, so only openings of its page here are seen.
# A person = one IP + browser. A family on one Wi-Fi with the same phone model is one person; a
# phone that changes network is two.
set -euo pipefail
LOG_GLOB="${1:-/var/log/nginx/moslimleader.access.log*}"
# shellcheck disable=SC2086
zcat -f $LOG_GLOB | awk -F'"' '
BEGIN {
  split("Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec", m, " ")
  for (i = 1; i <= 12; i++) mon[m[i]] = sprintf("%02d", i)
  bot = "bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|curl|wget|python|go-http|headless|lighthouse|monitor|uptime|axios|node-fetch|java/|scrapy|okhttp|gptbot|claude|perplexity|^-$|^$"
}
{
  split($2, r, " "); if (r[1] != "GET") next
  p = r[2]; g = ""
  if (p ~ /^\/api\/tareeq\/games\/score\?game=rahima/) g = "rahima"
  else if (p ~ /^(\/en)?\/tareeq\/games\/homat([?\/]|$)/ && p !~ /_rsc=/) g = "homat"
  if (g == "") next
  split($3, s, " "); if (s[1] != "200" && s[1] != "304") next
  if (tolower($6) ~ bot) next
  split($1, a, " "); split(substr(a[4], 2, 11), d, "/"); day = d[3] "-" mon[d[2]] "-" d[1]
  who = a[1] "|" $6
  opens[g]++
  if (first[g] == "" || day < first[g]) first[g] = day
  if (day > last[g]) last[g] = day
  if (!((g, who) in seen)) { seen[g, who] = 1; people[g]++ }
  if (!((g, who, day) in on)) { on[g, who, day] = 1; n = ++days[g, who]; if (n == 2) back[g]++; if (n == 3) reg[g]++ }
}
END {
  printf "%-8s %9s %9s %12s %12s   %s\n", "game", "people", "openings", "2+ days", "3+ days", "period"
  split("rahima homat", G, " ")
  for (i = 1; i <= 2; i++) { g = G[i]; printf "%-8s %9d %9d %12d %12d   %s\n", g, people[g], opens[g], back[g], reg[g], first[g] " to " last[g] }
}'
