require('dotenv').config();
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(express.json({ limit: '1mb' }));
app.use(express.static(PUBLIC_DIR));

function extractGeminiKey(rawInput) {
  if (!rawInput) return process.env.GEMINI_API_KEY || '';
  const trimmed = String(rawInput).trim();
  const keyMatch = trimmed.match(/AIza[0-9A-Za-z\-_]{20,}/);
  if (keyMatch) return keyMatch[0];
  try {
    const url = new URL(trimmed);
    const paramKey = url.searchParams.get('key');
    if (paramKey) return paramKey;
  } catch (_) {
    // مفتاح مباشر وليس رابطاً
  }
  return trimmed;
}

app.post('/api/cubic-ai', async (req, res) => {
  try {
    const {
      prompt,
      role = 'طالب',
      userName = 'مستخدم كيوبك',
      apiEndpointOrKey = '',
      model = DEFAULT_MODEL,
      history = []
    } = req.body || {};

    if (!prompt || !String(prompt).trim()) {
      return res.status(400).json({ error: 'اكتب رسالة أو اضغط زر الرسالة الجاهزة أولاً.' });
    }

    const apiKey = extractGeminiKey(apiEndpointOrKey);
    if (!apiKey) {
      return res.status(400).json({
        error: 'أدخل رابط أو مفتاح Gemini API في خانة الربط أو في ملف .env.'
      });
    }

    const selectedModel = String(model || DEFAULT_MODEL).trim();
    const systemInstruction =
      `أنت "كيوبك Ai" داخل منصة "كيوبك" (Cubic) لـ "مدرسة كيوب". ` +
      `المستخدم الحالي هو (${userName}) بدور (${role}). ` +
      `أجب باللغة العربية بأسلوب واضح ومنظم ومساعد في الواجبات، الاختبارات، المرفقات، الفيديوهات، والخطط الدراسية.`;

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

    let endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      selectedModel
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    if (String(apiEndpointOrKey).trim().startsWith('http')) {
      const parsed = new URL(String(apiEndpointOrKey).trim());
      if (parsed.pathname.includes(':generateContent')) {
        if (!parsed.searchParams.get('key')) {
          parsed.searchParams.set('key', apiKey);
        }
        endpoint = parsed.toString();
      }
    }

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
        error: data?.error?.message || 'تعذر الاتصال بواجهة Gemini API.'
      });
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || 'تم استلام الرد بدون نص.';

    return res.json({
      model: selectedModel,
      reply: replyText
    });
  } catch (err) {
    console.error('Cubic AI Error:', err);
    return res.status(500).json({ error: 'حدث خطأ في السيرفر أثناء معالجة الطلب.' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`منصة كيوبك تعمل على http://localhost:${PORT}`);
});
