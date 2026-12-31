# AI rounds on all maps, four at a time: sh runall.sh <rounds>
for g in "marine suburb beach" "fort moon local" "gateway csmt dhobi" "sealink gully"; do (for m in $g; do timeout 100 node stuck.mjs $1 $m; done) > /tmp/r-$(echo $g | cut -d' ' -f1).log 2>&1 & done; wait; cat /tmp/r-marine.log /tmp/r-fort.log /tmp/r-gateway.log /tmp/r-sealink.log
