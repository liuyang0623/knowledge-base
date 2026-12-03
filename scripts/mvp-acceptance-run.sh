#!/usr/bin/env bash
# T-133 smoke: G1–G6 via same-origin /api proxy (not a substitute for UI checklist).
set -euo pipefail
BASE="${KB_API_BASE:-http://localhost:3000/api/v1}"
STAMP=$(date +%s)
JAR_A=/tmp/kb-mvp-a.txt
JAR_B=/tmp/kb-mvp-b.txt
rm -f "$JAR_A" "$JAR_B"
EMAIL_A="mvp_a_${STAMP}@example.com"
EMAIL_B="mvp_b_${STAMP}@example.com"
PASS='password123'
KW="mvpkw${STAMP}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

req() {
  local jar=$1 method=$2 path=$3
  shift 3
  if [[ $# -gt 0 ]]; then
    curl -sS -c "$jar" -b "$jar" -X "$method" \
      -H 'content-type: application/json' \
      -d "$1" \
      "${BASE}${path}"
  else
    curl -sS -c "$jar" -b "$jar" -X "$method" "${BASE}${path}"
  fi
}

plant() {
  local email=$1
  (cd "$ROOT/services/api" && pnpm exec tsx <<EOF
import { prisma } from "./src/lib/prisma.ts";
import { sha256 } from "./src/lib/crypto.ts";
async function main() {
  const email = "$email";
  const ch = await prisma.emailVerificationChallenge.findFirst({
    where: { email, consumedAt: null },
    orderBy: { createdAt: "desc" },
  });
  if (!ch) throw new Error("no challenge for " + email);
  await prisma.emailVerificationChallenge.update({
    where: { id: ch.id },
    data: { codeHash: sha256("654321") },
  });
  await prisma.\$disconnect();
}
main();
EOF
)
}

doc_json() {
  python3 -c "import json; print(json.dumps({'type':'doc','content':[{'type':'paragraph','content':[{'type':'text','text':json.loads('$1') if False else '''$1'''}]}]}))" 2>/dev/null || \
  python3 - <<PY
import json
print(json.dumps({"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"""$1"""}]}]}))
PY
}

echo "== health =="
curl -sS "$BASE/health"; echo

echo "== register A/B =="
req "$JAR_A" POST /auth/register "{\"email\":\"$EMAIL_A\",\"password\":\"$PASS\",\"displayName\":\"MVP A\"}"; echo
req "$JAR_B" POST /auth/register "{\"email\":\"$EMAIL_B\",\"password\":\"$PASS\",\"displayName\":\"MVP B\"}"; echo
plant "$EMAIL_A"
plant "$EMAIL_B"
req "$JAR_A" POST /auth/verify-email "{\"email\":\"$EMAIL_A\",\"code\":\"654321\"}" > /tmp/mvp-a-user.json
req "$JAR_B" POST /auth/verify-email "{\"email\":\"$EMAIL_B\",\"code\":\"654321\"}" > /tmp/mvp-b-user.json
USER_A=$(python3 -c "import json;print(json.load(open('/tmp/mvp-a-user.json'))['user']['id'])")
USER_B=$(python3 -c "import json;print(json.load(open('/tmp/mvp-b-user.json'))['user']['id'])")
echo "USER_A=$USER_A USER_B=$USER_B"

echo "== G1 space + tree =="
SPACE=$(req "$JAR_A" POST /spaces "{\"name\":\"MVP Space $STAMP\",\"slug\":\"mvp-$STAMP\",\"description\":\"t133\"}")
echo "$SPACE" | head -c 240; echo
SPACE_ID=$(echo "$SPACE" | python3 -c "import sys,json;print(json.load(sys.stdin)['space']['id'])")

make_page() {
  local title=$1 parent=$2 text=$3
  local payload
  if [[ -n "$parent" ]]; then
    payload=$(python3 - <<PY
import json
print(json.dumps({
  "title": "$title",
  "parentId": "$parent",
  "status": "published",
  "contentJson": {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"$text"}]}]},
}))
PY
)
  else
    payload=$(python3 - <<PY
import json
print(json.dumps({
  "title": "$title",
  "status": "published",
  "contentJson": {"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"$text"}]}]},
}))
PY
)
  fi
  req "$JAR_A" POST "/spaces/$SPACE_ID/pages" "$payload"
}

P1=$(make_page "L1 Root" "" "root $KW")
P1_ID=$(echo "$P1" | python3 -c "import sys,json;print(json.load(sys.stdin)['page']['id'])")
P2=$(make_page "L2 Child" "$P1_ID" "child")
P2_ID=$(echo "$P2" | python3 -c "import sys,json;print(json.load(sys.stdin)['page']['id'])")
P3=$(make_page "L3 Grand" "$P2_ID" "grand")
P3_ID=$(echo "$P3" | python3 -c "import sys,json;print(json.load(sys.stdin)['page']['id'])")
P4=$(make_page "Page Four" "" "four")
P4_ID=$(echo "$P4" | python3 -c "import sys,json;print(json.load(sys.stdin)['page']['id'])")
P5=$(make_page "Page Five" "" "five")
P5_ID=$(echo "$P5" | python3 -c "import sys,json;print(json.load(sys.stdin)['page']['id'])")
COUNT=$(req "$JAR_A" GET "/spaces/$SPACE_ID/pages" | python3 -c "import sys,json;print(len(json.load(sys.stdin)['pages']))")
echo "G1_OK pages=$COUNT chain=$P1_ID>$P2_ID>$P3_ID"

echo "== G2 search =="
SEARCH=$(req "$JAR_A" GET "/spaces/$SPACE_ID/search?q=$KW")
echo "$SEARCH" | python3 -c "
import sys,json
d=json.load(sys.stdin)
items=d.get('results') or d.get('pages') or d.get('items') or []
print('G2_hits', len(items))
print(json.dumps(d)[:500])
"

echo "== G3 links =="
LINK_BODY=$(python3 - <<PY
import json
print(json.dumps({
  "contentJson": {
    "type": "doc",
    "content": [{
      "type": "paragraph",
      "content": [{
        "type": "pageLink",
        "attrs": {"pageId": "$P3_ID", "title": "L3 Grand"},
      }],
    }],
  },
}))
PY
)
req "$JAR_A" PATCH "/pages/$P1_ID" "$LINK_BODY" > /tmp/mvp-link.json
BL=$(req "$JAR_A" GET "/pages/$P3_ID/backlinks")
echo "$BL" | python3 -c "import sys,json;d=json.load(sys.stdin);print('G3_backlinks',[b.get('title') for b in d.get('backlinks',[])])"

echo "== G4 comment @ + versions =="
req "$JAR_A" POST "/spaces/$SPACE_ID/members" "{\"email\":\"$EMAIL_B\",\"role\":\"editor\"}"; echo
CMT=$(req "$JAR_A" POST "/pages/$P1_ID/comments" "{\"body\":\"hello mention\",\"mentionedUserIds\":[\"$USER_B\"]}")
echo "$CMT" | python3 -c "import sys,json;d=json.load(sys.stdin);print('G4_comment', d.get('comment',{}).get('id'), d.get('error'))"
NOTIF=$(req "$JAR_B" GET "/notifications")
echo "$NOTIF" | python3 -c "
import sys,json
d=json.load(sys.stdin)
items=d.get('notifications') or d.get('items') or []
print('G4_notif_count', len(items))
print([(n.get('type') or n.get('kind'), str(n.get('title') or n.get('body') or '')[:80]) for n in items[:5]])
"

PATCH1=$(python3 - <<PY
import json
print(json.dumps({"contentJson":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"version-one-$KW"}]}]}}))
PY
)
PATCH2=$(python3 - <<PY
import json
print(json.dumps({"contentJson":{"type":"doc","content":[{"type":"paragraph","content":[{"type":"text","text":"version-two"}]}]}}))
PY
)
req "$JAR_A" PATCH "/pages/$P5_ID" "$PATCH1" > /dev/null
req "$JAR_A" PATCH "/pages/$P5_ID" "$PATCH2" > /dev/null
VERS=$(req "$JAR_A" GET "/pages/$P5_ID/versions")
echo "$VERS" | python3 -c "import sys,json;vs=json.load(sys.stdin).get('versions') or [];print('G4_versions_before',len(vs))"
VID=$(echo "$VERS" | python3 -c "import sys,json;vs=json.load(sys.stdin).get('versions') or [];print(vs[-1]['id'] if vs else '')")
REST=$(req "$JAR_A" POST "/pages/$P5_ID/versions/$VID/restore" "{}")
echo "$REST" | python3 -c "import sys,json;d=json.load(sys.stdin);print('G4_restore', 'ok' if d.get('page') else d.get('error'))"
echo "$REST" | python3 -c "
import sys,json
d=json.load(sys.stdin)
c=d.get('page',{}).get('contentJson')
print('G4_restored_text_snip', json.dumps(c)[:120])
"
VERS2=$(req "$JAR_A" GET "/pages/$P5_ID/versions")
echo "$VERS2" | python3 -c "import sys,json;print('G4_versions_after',len(json.load(sys.stdin).get('versions') or []))"

echo "== G5a =="
req "$JAR_A" GET /auth/me | python3 -c "import sys,json;print('G5a_me',json.load(sys.stdin)['user']['email'])"
req "$JAR_A" GET /spaces | python3 -c "import sys,json;print('G5a_spaces',len(json.load(sys.stdin).get('spaces') or []))"

echo "== G6 =="
req "$JAR_B" GET /notifications/unread-count; echo
req "$JAR_B" GET /notifications/preferences; echo

echo "META STAMP=$STAMP SPACE=$SPACE_ID KW=$KW EMAIL_A=$EMAIL_A EMAIL_B=$EMAIL_B"
