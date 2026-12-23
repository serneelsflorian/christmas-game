pkill -f "^node .*server/index.ts"; sleep 1
Q=/tmp/claude-0/-home-claude/525b9d6c-5848-50e4-af5a-412a6ff4df92/scratchpad
cd /home/claude/christmas-game && (DATA_DIR=$Q/f19data \
 PUBLIC_BASE_URL=http://christmas-card.scaffoldes.be:5174/play/ \
 APP_BASE_URL=http://christmas-card-admin.scaffoldes.be:5174 \
 PUBLIC_HOST=christmas-card.scaffoldes.be \
 PUBLIC_ALIASES=steven-card.scaffoldes.be,nestchristmas.scaffoldes.be \
 CARD_HOSTS=steven-card=steven-card.scaffoldes.be \
 REDIRECT_HOSTS=${REDIR:-} \
 ALLOWED_HOSTS=localhost:5174,127.0.0.1:5174,nestchristmas.scaffoldes.be:5174 \
 nohup npm start > $Q/f19.log 2>&1 &)
sleep 4
