P=tr.sneyver.paylasim; f(){ echo "== foto $1"; adb exec-out screencap -p > /tmp/cikti/$1.png; adb shell pidof $P; }
curl -sL -o /tmp/v6.apk https://sneyver42.github.io/sosyalmedya/merkez/paylasim-merkezi.apk
ac(){ adb shell am start -W -n $P/.Ana | grep -E "Launch|Total"; }
adb uninstall $P; adb logcat -c; adb install -r test/v5.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS; ac; sleep 20; f 1-v5
adb install -r /tmp/v6.apk; adb shell dumpsys package $P | grep versionCode; ac; sleep 15; f 2-v6; adb shell input keyevent HOME; sleep 2; ac; sleep 4; f 3-geri-donus
adb shell am force-stop $P; ac; sleep 3; f 4-soguk-3sn; sleep 9; f 5-soguk-12sn
adb shell input keyevent BACK; sleep 2; ac; sleep 4; f 6-geri-tusu
adb shell am force-stop $P; adb emu network speed edge; adb emu network delay edge; ac; sleep 6; f 7-yavas-6sn; sleep 20; f 8-yavas-26sn; adb emu network speed full; adb emu network delay none
adb shell am force-stop $P; adb shell svc wifi disable; adb shell svc data disable; sleep 2; ac; sleep 8; f 9-agsiz; adb shell svc wifi enable; adb shell svc data enable; sleep 15; f 10-ag-geldi
adb logcat -d | grep -E "FATAL|AndroidRuntime|chromium.*(CONSOLE|merkez)|cr_|Render" | tail -60 | cut -c1-300
