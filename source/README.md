# WASEEM STUDIO
تطبيق ويب ثابت (PWA). كل المعالجة على جهاز المستخدم، ولا يحتاج خادمًا أو مفاتيح.

## الاستضافة والتثبيت على الآيفون
1. جذر المستودع هو الموقع الجاهز. انشره على أي استضافة ملفات ثابتة عبر https، مثل GitHub Pages.
2. افتح الرابط في Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».

يحتاج Safari 16.4 أو أحدث، أو Chrome حديثًا.

## البناء
```
npm ci
node build.mjs            # يكتب في جذر المستودع
OUT=/tmp/site node build.mjs   # نسخة منفصلة للتجربة
node tools/serve.mjs /tmp/site
```

## أين أجد ماذا
- `editor/`: المحرر الرئيسي. `model.js` بيانات المشروع، `gl.js` و`engine.js` الرسم والتشغيل والتصدير، `audio.js` و`sound.worker.js` الصوت، `smart.js` الأدوات الذكية، `panels.js` اللوحات، `catalog.js` الفلاتر والمؤثرات والقوالب.
- `src/`: استوديو المتحدث والوحدات المشتركة. النصوص الإنجليزية في `src/en.js`.
- `public/`: ملفات تُنسخ كما هي.

النماذج في `models/`: ‏RVM MobileNetV3 (‏GPL-3.0)، ‏MediaPipe Face Landmarker، وWhisper base الناتج من `tools/prepare_whisper.py`.

خطوط ثمانية مضمّنة في `assets/type.bin` لاستخدام التطبيق فقط. لا ترفع ملفات الخط الأصلية إلى المستودع.
