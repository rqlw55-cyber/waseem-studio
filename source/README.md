# WASEEM STUDIO
تطبيق ويب ثابت (PWA). كل المعالجة على جهاز المستخدم، ولا يحتاج خادمًا أو مفاتيح.

## الاستضافة والتثبيت على الآيفون
1. ارفع محتوى مجلد `dist` إلى أي استضافة ملفات ثابتة عبر https.
2. افتح الرابط في Safari، ثم زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».

## البناء
`FONTS="<مجلد خط ثمانية>" MODELS="<مجلد النماذج>" node build.mjs` ثم `node tools/serve.mjs dist`

النماذج: `rvm.onnx` (RVM MobileNetV3، ‏GPL-3.0)، `face_landmarker.task` (MediaPipe)، و`whisper-*` الناتجة من `tools/prepare_whisper.py`.
