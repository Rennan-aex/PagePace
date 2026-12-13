#!/bin/bash
# M3-T06: one measurement round of the PDF viewer scroll and the text extraction on a phone.
# usage: round.sh <pdf: rebus|phobos> <scenario> <round#> <outdir>
#   E = extraction alone, S = scroll alone, C = scroll + extraction at the same time,
#   Z = extraction started, then the viewer opened and scrolled, then closed (serialized path).
# Needs a debug install with the suffix .m3t06 (see README) and the two PDFs in files/pdfs.
# Run it from this folder in Git Bash; it drives the phone, so keep the phone free.
set -u
export MSYS_NO_PATHCONV=1
PDF=$1; SC=$2; R=$3; OUT=$4; P=com.pagepace.reader.m3t06; PORT=9341
case $PDF in rebus) IDX=0; ID=6160c11d7f12e829c3f41680567e1796d639a59e9d3538a06faace596bc407a5;; phobos) IDX=1; ID=68ae9ee63a091a8c5ec7f169cde1ab16bcf3b2d11b692d58fcd2b79f2f56d11b;; esac
TAG="$PDF-$SC-$R"; LOG="$OUT/$TAG.txt"; : > "$LOG"
cdp(){ node "$(dirname "$0")/cdpx.cjs" $PORT "$1"; }
now(){ adb shell date +%s%3N | tr -d '\r'; }
TOP=$(adb shell dumpsys activity activities | grep -m1 topResumedActivity)
case "$TOP" in *com.miui.home*|*m3t06*) ;; *) echo "ABORT foreground: $TOP"; exit 3;; esac
adb shell am force-stop $P; sleep 1
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1; sleep 5
MAIN=$(adb shell pidof $P | tr -d '\r'); adb forward tcp:$PORT localabstract:webview_devtools_remote_$MAIN >/dev/null
# fresh extraction state, then reload so the card re-mounts with pageCount 0
cdp "await Capacitor.Plugins.CapacitorSQLite.run({database:'pagepace_library',statement:'UPDATE library_books SET pageCount=0 WHERE id=?;',values:['$ID'],transaction:true,readonly:false}); location.reload(); return 'reset'" >/dev/null
sleep 4
UID_=$(adb shell pm list packages -U $P | sed "s/.*uid://" | tr -d "\r")
REND=$(adb shell dumpsys activity processes | grep -oE "[0-9]+:com.google.android.webview:sandboxed[^/]*/u0a$((UID_-10000))i" | cut -d: -f1 | sort -u | tr '\n' ' ')
echo "pids main=$MAIN renderer=$REND" >> "$LOG"
sample(){ # one summed sample: "t total main pdf rend"
  local PDFP=$(adb shell pidof $P:pdf | tr -d '\r'); local line="$(now)"; local tot=0
  for p in $MAIN $PDFP $REND; do v=$(adb shell dumpsys meminfo $p | grep "TOTAL PSS" | awk '{print $3}' | tr -d '\r'); v=${v:-0}; tot=$((tot+v)); line="$line $p=$v"; done
  echo "mem $tot $line"; }
for i in 1 2 3; do sample >> "$LOG"; sleep 1; done; sed -i 's/^mem /idle /' "$LOG"
if [ $SC == Z ]; then echo "ext_start $(now)" >> "$LOG"; cdp "document.querySelectorAll('details')[$IDX].open=true; return 'go'" >/dev/null; sleep 1; fi
if [ $SC != E ]; then
  cdp "document.querySelectorAll('.book-standard')[$IDX].click(); return 'open'" >/dev/null; sleep 4
  PDFP=$(adb shell pidof $P:pdf | tr -d '\r'); echo "pdfpid=$PDFP" >> "$LOG"
  for i in 1 2 3; do sample >> "$LOG"; sleep 1; done; sed -i 's/^mem /viewidle /' "$LOG"
  adb shell dumpsys gfxinfo $PDFP reset >/dev/null
fi
rm -f "$OUT/.stop"
( while [ ! -f "$OUT/.stop" ]; do sample >> "$LOG"; done ) & SAMP=$!
if [ $SC == E ]; then
  echo "ext_start $(now)" >> "$LOG"
  cdp "document.querySelectorAll('details')[$IDX].open=true; return 'go'" >/dev/null
  for i in $(seq 1 60); do d=$(cdp "const m=performance.getEntriesByName('pagepace-extraction')[0]; return m?String(Math.round(m.duration))+' '+m.detail.pages:''"); [ -n "$d" ] && break; sleep 0.5; done
  echo "ext_done $(now) $d" >> "$LOG"
else
  echo "scroll_start $(now)" >> "$LOG"
  adb shell 'for i in 1 2 3 4 5 6; do input swipe 540 1800 540 700 200; sleep 0.3; done; for i in 1 2 3 4 5 6; do input swipe 540 700 540 1800 200; sleep 0.3; done' & SW=$!
  if [ $SC == C ]; then sleep 1.5; echo "ext_start $(now)" >> "$LOG"; cdp "document.querySelectorAll('details')[$IDX].open=true; return 'go'" >/dev/null; fi
  wait $SW; echo "scroll_end $(now)" >> "$LOG"; adb shell dumpsys gfxinfo $PDFP > "$OUT/$TAG.gfx"
  if [ $SC == Z ]; then
    echo "status_hidden $(cdp "return document.querySelectorAll('.book-progress-label[role=status]')[$IDX].textContent+' | '+document.visibilityState")" >> "$LOG"
    adb shell input keyevent 4; echo "viewer_closed $(now)" >> "$LOG"
    for i in $(seq 1 80); do d=$(cdp "const m=performance.getEntriesByName('pagepace-extraction')[0]; return m?String(Math.round(m.duration))+' '+m.detail.pages:''"); [ -n "$d" ] && break; sleep 0.5; done; echo "ext_done $(now) $d" >> "$LOG"
  fi
  if [ $SC == C ]; then for i in $(seq 1 60); do d=$(cdp "const m=performance.getEntriesByName('pagepace-extraction')[0]; return m?String(Math.round(m.duration))+' '+m.detail.pages:''"); [ -n "$d" ] && break; sleep 0.5; done; echo "ext_done $(now) $d" >> "$LOG"; fi
fi
touch "$OUT/.stop"; wait $SAMP; rm -f "$OUT/.stop"
echo "done $TAG"
