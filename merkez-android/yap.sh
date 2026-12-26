#!/bin/bash
# yap.sh <çıktı.apk> [deneme adresi] : imzasız APK. Gradle gerekmez; Android SDK'nın kendi araçları yeter.
set -e; cd "$(dirname "$0")"
SDK=${ANDROID_HOME:?}; BT=$(ls -d $SDK/build-tools/3[45]* | sort -V | tail -1); PL=$SDK/platforms/android-35/android.jar; T=$(mktemp -d)
cp -r AndroidManifest.xml res java $T/
if [ -n "$2" ]; then sed -i "s#<string name=\"adres\">[^<]*#<string name=\"adres\">$2#" $T/res/values/degerler.xml; sed -i 's/usesCleartextTraffic="false"/usesCleartextTraffic="true" android:debuggable="true"/' $T/AndroidManifest.xml; fi
$BT/aapt2 compile --dir $T/res -o $T/res.zip
$BT/aapt2 link -o $T/a.apk -I $PL --manifest $T/AndroidManifest.xml --java $T/gen --min-sdk-version 29 --target-sdk-version 35 --version-code $(cat surum.txt) --version-name 1.$(cat surum.txt) $T/res.zip
mkdir $T/cls; javac -nowarn -encoding UTF-8 --release 17 -cp $PL -d $T/cls $(find $T/java $T/gen -name '*.java')
$BT/d8 --release --min-api 29 --lib $PL --output $T $(find $T/cls -name '*.class')
(cd $T && zip -q a.apk classes.dex); $BT/zipalign -f 4 $T/a.apk "$1"; ls -la "$1"
