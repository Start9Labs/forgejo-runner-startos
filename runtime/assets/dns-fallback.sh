#!/bin/sh
# Redirects DNS for Docker's two fallback public resolvers to this host's first two upstream nameservers, in order.
# Docker substitutes those resolvers on a default bridge whose host lists only loopback nameservers.
# A host with one upstream nameserver receives both; a host with two keeps its failover order.
set -eu
upstreams=
for file in /etc/resolv.conf /run/systemd/resolve/resolv.conf; do
  [ -r "$file" ] || continue
  upstreams=$(awk '$1 == "nameserver" && $2 ~ /^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$/ && $2 !~ /^127\./ { print $2; if (++n == 2) exit }' "$file")
  [ -z "$upstreams" ] || break
done
if [ -z "$upstreams" ]; then
  echo 'dns-fallback: no non-loopback IPv4 nameserver to redirect to' >&2
  exit 0
fi
first=$(printf '%s\n' "$upstreams" | sed -n 1p)
second=$(printf '%s\n' "$upstreams" | sed -n 2p)
chain=RUNNER_DNS_FALLBACK
iptables -t nat -N "$chain" 2>/dev/null || iptables -t nat -F "$chain"
for pair in "8.8.8.8 $first" "8.8.4.4 ${second:-$first}"; do
  set -- $pair
  for protocol in udp tcp; do
    iptables -t nat -A "$chain" -d "$1" -p "$protocol" --dport 53 -j DNAT --to-destination "$2"
  done
done
iptables -t nat -C PREROUTING -j "$chain" 2>/dev/null || iptables -t nat -I PREROUTING -j "$chain"
