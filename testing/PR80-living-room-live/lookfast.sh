# lookfast.sh OUT: A = main (5175), B = PR (5176). One size per shard, 4 at a time; the living room on main is asked with ?look=new.
Q=/tmp/claude-0/-home-claude/525b9d6c-5848-50e4-af5a-412a6ff4df92/scratchpad; O=$1; mkdir -p $O/a $O/b; cd $Q/qrdec; export Q O
job() { q=""; [ $1 = a ] && [ $3 = living-room ] && q="?look=new"; r=$Q/mainwt; [ $1 = b ] && r=$Q/realart; SHARD=-$3-$4-$5 SCENES=$3 SIZES=$4 MODES=$5 QUERY=$q BASE=http://127.0.0.1:$2 REPO=$r DATA_DIR=$Q/f20data timeout 200 node --experimental-strip-types vscene.cjs $O/$1 > $O/$1-$3-$4-$5.log 2>&1 || echo "SHARD FAILED $*"; }; export -f job
for z in 390x844 360x740 390x664; do for s in living-room kitchen attic porch bedroom office; do for m in normal easy; do echo "a 5175 $s $z $m"; echo "b 5176 $s $z $m"; done; done; done | xargs -P 4 -L1 bash -c 'job $0 $1 $2 $3 $4'
(cd $O; python3 $Q/qrdec/vdiff.py a b diff.json); cat $O/*.log | grep -vE '"notPlaced":\[\],"errors":\[\]' | head
