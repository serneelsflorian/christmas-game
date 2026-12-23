# Shots of build A (5175, main) and B (5174, PR) at the same time, one shard per scene, then compared.
# Usage: lookpair.sh OUT [SIZES]
Q=/tmp/claude-0/-home-claude/525b9d6c-5848-50e4-af5a-412a6ff4df92/scratchpad; O=$1; cd $Q/qrdec; mkdir -p $O/a $O/b
job() { SHARD=-$3 SCENES=$3 BASE=http://127.0.0.1:$2 REPO=$4 DATA_DIR=$Q/f20data SIZES=${SZ} timeout 900 node --experimental-strip-types vscene.cjs $O/$1 > $O/$1-$3.log 2>&1 || echo "SHARD FAILED $1 $3"; }
export -f job; export Q O SZ=${2:-390x844,360x740,390x664}
for s in living-room kitchen attic porch bedroom office; do echo "a 5175 $s $Q/mainwt"; echo "b 5174 $s /home/claude/christmas-game"; done | xargs -P ${JOBS:-4} -L 1 bash -c 'job $0 $1 $2 $3'
python3 vdiff.py $O/a $O/b $O/diff.json; cat $O/a-*.log $O/b-*.log | grep -vE '"notPlaced":\[\],"errors":\[\]' | head
