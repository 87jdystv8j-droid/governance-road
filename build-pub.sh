#!/bin/sh
# 从仓库根目录白名单生成 pub/，禁止手工维护 pub/。
# 用法: ./build-pub.sh
# 产物: pub/（站点文件）、pub-manifest.txt（pub 内相对路径清单）、pub.tar.gz（pub/ + pub-manifest.txt）
set -eu
cd "$(dirname "$0")"

FILES="index.html 404.html migrate.html migration-config.js migration-receive.js logo.svg split-manifest.json version.json .nojekyll"
DIRS="css chunks fonts img anim avatars api site"

for f in $FILES; do
  [ -f "$f" ] || { echo "FAIL missing root file: $f" >&2; exit 1; }
done
for d in $DIRS; do
  [ -d "$d" ] || { echo "FAIL missing root dir: $d" >&2; exit 1; }
done

# 只删本目录下的 pub，避免误删
case "$(pwd)" in
  */fix-surge|*/governance-road|*/governance-road-*) ;;
  *) echo "FAIL unexpected cwd: $(pwd)" >&2; exit 1 ;;
esac
rm -rf pub
mkdir pub

for f in $FILES; do cp -a "$f" "pub/$f"; done
for d in $DIRS; do cp -a "$d" "pub/$d"; done

# 白名单外敏感/开发文件不得进 pub
FORBIDDEN=$(find pub \( -name 'README.md' -o -name 'wrangler.toml' -o -name 'STATUS.md' \
  -o -name '.surgeignore' -o -name '*.map' -o -path 'pub/screenshots/*' \) -type f | wc -l)
FORBIDDEN=$(echo "$FORBIDDEN" | tr -d ' ')
if [ "$FORBIDDEN" != "0" ]; then
  echo "FAIL forbidden files in pub: $FORBIDDEN" >&2
  find pub \( -name 'README.md' -o -name 'wrangler.toml' -o -name 'STATUS.md' \
    -o -name '.surgeignore' -o -name '*.map' -o -path 'pub/screenshots/*' \) -type f >&2
  exit 1
fi

# index 必须与根目录字节一致（md5 + 字节数双核）
ROOT_MD5=$(md5sum index.html | awk '{print $1}')
PUB_MD5=$(md5sum pub/index.html | awk '{print $1}')
ROOT_BYTES=$(wc -c < index.html | tr -d ' ')
PUB_BYTES=$(wc -c < pub/index.html | tr -d ' ')
echo "index.html root ${ROOT_BYTES}B md5=${ROOT_MD5}"
echo "pub/index.html ${PUB_BYTES}B md5=${PUB_MD5}"
if [ "$ROOT_MD5" != "$PUB_MD5" ] || [ "$ROOT_BYTES" != "$PUB_BYTES" ]; then
  echo "FAIL index md5/bytes mismatch" >&2
  exit 1
fi

# 每个白名单文件/目录逐字节核对（diff -r 对文件与目录均可）
for f in $FILES; do diff -q "$f" "pub/$f" >/dev/null; done
for d in $DIRS; do diff -qr "$d" "pub/$d" >/dev/null; done
echo "diff root-vs-pub whitelist: identical"

COUNT=$(find pub -type f | wc -l | tr -d ' ')
(cd pub && find . -type f | sed 's|^\./||' | LC_ALL=C sort) > pub-manifest.txt
MANIFEST_LINES=$(wc -l < pub-manifest.txt | tr -d ' ')
echo "pub files: ${COUNT}"
echo "pub-manifest.txt lines: ${MANIFEST_LINES}"
echo "forbidden in pub: ${FORBIDDEN}"
ls -A pub

tar -czf pub.tar.gz pub pub-manifest.txt
echo "pub.tar.gz $(wc -c < pub.tar.gz | tr -d ' ')B md5=$(md5sum pub.tar.gz | awk '{print $1}')"
echo "tar entries: $(tar -tzf pub.tar.gz | grep -v '/$' | wc -l | tr -d ' ')"
