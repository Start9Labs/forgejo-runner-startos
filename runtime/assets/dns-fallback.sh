#!/bin/sh
# Redirects DNS for Docker's fallback public resolvers to this host's upstream nameserver.
# Docker substitutes those resolvers on a default bridge whose host lists only loopback nameservers.
set -eu
upstream=
for file in /etc/resolv.conf /run/systemd/resolve/resolv.conf; do
  [ -r "$file" ] || continue
  upstream=$(awk '$1 == "nameserver" && $2 ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && $2 !~ /^127\./ { print $2; exit }' "$file")
  [ -z "$upstream" ] || break
done
if [ -z "$upstream" ]; then
  echo 'dns-fallback: no non-loopback IPv4 nameserver to redirect to' >&2
  exit 0
fi
chain=RUNNER_DNS_FALLBACK
iptables -t nat -N "$chain" 2>/dev/null || iptables -t nat -F "$chain"
for server in 8.8.8.8 8.8.4.4; do
  for protocol in udp tcp; do
    iptables -t nat -A "$chain" -d "$server" -p "$protocol" --dport 53 -j DNAT --to-destination "$upstream"
  done
done
iptables -t nat -C PREROUTING -j "$chain" 2>/dev/null || iptables -t nat -I PREROUTING -j "$chain"
