set -x
# Yayındaki imzalı uygulama: iner, kurulur, açılır mı
A=https://sneyver42.github.io/sosyalmedya/merkez/paylasim-merkezi.apk
curl -sIL $A | grep -i "HTTP\|content-type\|length"
curl -sL -o /tmp/canli.apk $A; sha256sum /tmp/canli.apk
adb logcat -c
adb uninstall tr.sneyver.paylasim
adb install -r test/eski.apk
adb install -r /tmp/canli.apk
adb shell dumpsys package tr.sneyver.paylasim | grep versionCode
adb shell am start -W -n tr.sneyver.paylasim/.Ana
sleep 25
adb exec-out screencap -p > /tmp/cikti/canli.png
adb shell pidof tr.sneyver.paylasim
adb logcat -d | grep -E "FATAL|AndroidRuntime: " | head
