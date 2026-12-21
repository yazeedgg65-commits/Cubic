require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname)));

// نقطة نهاية لمساعد كيوبك Ai (تستخدم مفتاح السيرفر أو المفتاح المرسل من الواجهة)
app.post('/api/cubic-ai', async (req, res) => {
  try {
    const { prompt, role = 'طالب', apiKey: clientApiKey, history = [] } = req.body || {};
    const apiKey = (clientApiKey && String(clientApiKey).trim()) || process.env.GEMINI_API_KEY;

    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ error: 'يرجى إدخال سؤال أو رسالة لكيوبك Ai.' });
    }

    if (!apiKey) {
      return res.status(400).json({
        error: 'لم يتم العثور على مفتاح Gemini API. أضفه في ملف .env أو داخل إعدادات كيوبك Ai.'
      });
    }

    const systemInstruction =
      `أنت "كيوبك Ai" (Cubic AI)، المساعد الذكي الرسمي لمنصة "كيوبك" (Cubic) التابعة لـ "مدرسة كيوب". ` +
      `المستخدم الحالي مسجل بدور: ${role}. ` +
      `أجب باللغة العربية بأسلوب واضح ومنظم ومشجع، وساعد الطلاب والمعلمين والمديرين في الدروس، الواجبات، الخطط الدراسية، والجدول المدرسي.`;

    const contents = [
      ...history.slice(-8).map((item) => ({
        role: item.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(item.text || '') }]
      })),
      {
        role: 'user',
        parts: [{ text: String(prompt) }]
      }
    ];

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        contents
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data?.error?.message || 'حدث خطأ أثناء الاتصال بخدمة Gemini.'
      });
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || '')
        .join('')
        .trim() || 'لم يتم استلام رد نصي من النموذج.';

    return res.json({
      model: GEMINI_MODEL,
      reply: replyText
    });
  } catch (err) {
    console.error('Cubic AI Error:', err);
    return res.status(500).json({ error: 'تعذر إتمام الطلب في السيرفر.' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`كيوبك (Cubic) يعمل الآن على http://localhost:${PORT}`);
});
