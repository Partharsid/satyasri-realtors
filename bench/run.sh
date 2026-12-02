#!/bin/sh
# usage: bench/run.sh label "node flags" [--env K=V ...]
l="$1"; f="$2"; shift 2
node bench/memory.mjs --label "$l" --node "--expose-gc $f" "$@" 2>&1 | grep -v "^\[lead\]"
