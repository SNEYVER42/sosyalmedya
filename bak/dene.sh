O=/tmp/cikti; mkdir -p $O
adb install -r /tmp/bak.apk; adb shell settings put secure enabled_accessibility_services bak.izle/bak.A:bak.izle/bak.B; adb shell settings put secure accessibility_enabled 1
adb shell dumpsys package com.google.android.youtube | grep -E "versionName|versionCode" > $O/surum.txt
s() { sleep $2; adb exec-out screencap -p > $O/$1.png; sleep 5; echo "=== $1 $(adb shell date +%T)" >> $O/an.txt; }
adb shell monkey -p com.google.android.youtube -c android.intent.category.LAUNCHER 1; s 1-acilis 30
adb shell input keyevent 4; adb shell monkey -p com.google.android.youtube -c android.intent.category.LAUNCHER 1; s 2-tekrar 15
adb shell input tap 970 2230; s 3-sag-alt 12
adb shell input tap 160 210; s 4-sol-ust 8
adb shell input tap 980 210; s 5-sag-ust 8
adb logcat -d -s BAKA:V BAKB:V BAK:V > $O/log.txt
