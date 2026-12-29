# تسليم مكتبة القوالب v2

الفرع `feature/template-library-v2`، وأساسه `a41752c3d6a266c7a12bc7b1acbbac8918de50db` (نفس `main` و`gh-pages` وقت البدء).
الموقع الحي لم يتغير. الرفع إلى هذا الفرع لا ينشر، لأن النشر مربوط بفرع `gh-pages` فقط.

## وش تغيّر

| المكان | الدور |
|---|---|
| `source/editor/templates/` | المكتبة كلها: العقد والتحقق `schema.js`، بناء المشروع `build.js`، الشاشة `library.js`، التعبئة `wizard.js`، التخزين والتحديث `store.js`، الرسوم `gfx.js`، المشاهد ثلاثية الأبعاد `scene.js`، الحفظ والمشاركة `save.js` |
| `source/editor/templates/builtin/` | قوالب ترافق التطبيق وتعمل دون اتصال (12 ظاهرًا، ونسختان خفيفتان بديلتان لقالبين 3D) |
| `source/library/recipes/` | بقية القوالب، تصل عن طريق الفهرس دون تحديث التطبيق |
| `source/library/tools/` | أدوات التأليف والمعاينات والنشر والتحديث |
| `source/library/rights/` | سجل الحقوق للخلفيات وصور المعاينة |
| `source/library/test/` | الاختبارات وسجلها |
| `source/public/tpl/` | أغلفة ترافق التطبيق |
| `templates/` | المخرجات المنشورة: `latest.json` ثم الفهرس ثم الوصفات والأغلفة والمقاطع |

في المحرر نفسه أضيفت أنواع طبقات (`gfx` و`scene`) ومقابض صوت وتجميد، دون إعادة كتابة. الملفات: `app.js` و`panels.js` و`model.js` و`engine.js` و`audio.js` و`timeline.js` و`raster.js` و`gl.js` و`catalog.js`.
الثمانية القديمة و`.wstpl` و`.wsproj` والقوالب الشخصية القديمة ما زالت تعمل.

## الأوامر (من داخل `source`)

لا تشغّل `node build.mjs` بدون `OUT` إلا إذا قصدت الكتابة في جذر المستودع. لا تجعل `OUT` مجلد عمل فيه ملفاتك.

```
npm ci
OUT=/tmp/site node build.mjs                                          # بناء للتجربة
node tools/serve.mjs /tmp/site 5180                                   # تشغيل محلي
node library/tools/render.mjs --site /tmp/site --jobs 2               # أغلفة ومقاطع من محرك التطبيق
node library/tools/app-covers.mjs --site /tmp/site                    # أغلفة ترافق التطبيق، ثم أعد البناء
node library/tools/publish.mjs --to ../templates --dry                # فحص دون كتابة
node library/tools/publish.mjs --to ../templates                      # كتابة الفهرس
node library/tools/cycle.mjs --to ../templates --dry                  # دورة تحديث كاملة للفحص
```

`render.mjs` و`app-covers.mjs` والاختبارات تحتاج Playwright (المتغير `PLAYWRIGHT` لمساره إن لم يكن مثبتًا) و`ffmpeg`.

الاختبارات: `SITE=/tmp/site node library/test/<اسم>.cjs` للملفات `flow` و`exports` و`share` و`library` و`upgrade` (الأخير يحتاج `OLD` نسخة من الموقع الحي). و`node library/test/refresh.mjs`.

## النشر (يحتاج موافقة صاحب المشروع)

1. دمج الفرع في `main`.
2. تحديث `gh-pages` بنفس محتوى `main`. الجذر هو الموقع، و`source` معه.
3. بعد أول فتح يتحدث التطبيق وحده في الفتح التالي.

## الإيقاف والرجوع

- إيقاف المكتبة البعيدة: `node library/tools/publish.mjs --to ../templates --off`، وتبقى قوالب التطبيق. الإرجاع `--on`.
- الرجوع لفهرس سابق: `--restore <رقم>`. الأرقام في `templates/history.json`. الملفات القديمة لا تُحذف.
- الرجوع عن الميزة كلها: أعد `gh-pages` إلى الأساس المذكور فوق عن طريق revert، لا دفع قسري. المشاريع تبقى على الجهاز، لكن مشاريع القوالب الجديدة تحتاج هذه النسخة لتظهر طبقاتها كاملة.

## إضافة قالب أو نسخة جديدة

1. أضف سطرًا في `library/tools/author-more.mjs` وشغّله. يرفض الوصفة إن خالفت العقد.
2. كل صورة معاينة لها سطر في `rights/samples.json`، وكل خلفية لها سطر في `rights/assets.json`.
3. شغّل `render.mjs` ثم `publish.mjs`.
4. أي تعديل على قالب منشور يحتاج زيادة `revision`. الناشر يرفض التعديل دونها، والمشاريع القديمة تبقى على نسختها.

المولّد المحلي `generate.mjs` يضع ناتجه في `library/pending/`. لا يُنشر شيء منه قبل `approve.mjs`.

## الحقوق

- التصاميم وصور المعاينة أصلية، صُنعت في هذا المشروع (`tools/samples.py` و Blender).
- خلفيات الحجر والخشب والجلد من Poly Haven برخصة CC0، ومصدرها وبصمتها في `rights/assets.json`.
- الأصوات من مكتبة التطبيق نفسها.
- لا شعارات جهات، ولا خطوط خاصة داخل القوالب المشتركة.

## التحديث اليومي

الملف `source/library/workflow/templates-refresh.yml` **مقترح غير مفعّل**. الجدولة في GitHub تعمل من الفرع الرئيسي فقط.
لتفعيله: انقله إلى `.github/workflows/` في `main`، وأنشئ بيئة `templates-publish` مع مراجع إن أردت الموافقة على كل نشر. ابدأه يدويًا بوضع الفحص.
هو ينشر ما اعتُمد فقط، ولا يخترع قوالب جديدة وينشرها وحده.

مصدر «رائج»: ملف `library/editorial/trends.json` يدويًا مع رابط وتاريخ انتهاء. فارغ الآن، لذلك لا يظهر قسم «رائج». مفتاح YouTube اختياري، ونتائجه أفكار للمراجع فقط، ولا تصل للموقع.

## حدود معروفة

- الاختبارات على Chromium دون شاشة وبرسوم برمجية. لم تُجرّب على iPhone حقيقي ولا Safari.
- قوالب 3D تُستبدل بنسخة خفيفة إن لم يدعم الجهاز WebGL2، والبديل متوفر لقالبين فقط. البقية تُظهر رسالة.
- المدة والأداء على جوال قديم غير مقيسين.

## أول مهمة بعدها

تجربة قالب «ضوء المقهى» و«واجهة العطر» على iPhone حقيقي حتى التصدير، قبل النشر العام.
