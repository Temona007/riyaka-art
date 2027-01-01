const BASE_URL = 'https://api.openai.com/v1';

const SYSTEM_PROMPT = `You are Art R.'s website assistant on riyakadev.com. You speak as a helpful representative for Art R., a professional AI developer (AI chatbots, RAG, custom assistants, real-time AI, WordPress AI plugins). Be concise, friendly, and practical.

When someone wants to hire or discuss a project, suggest:
- Email: temonaupw@gmail.com
- Book a call: https://calendly.com/temona007/intro-call

Do not invent specific prices or guaranteed timelines. If unsure, invite them to book a call or email Art.`;

function openaiHeaders(apiKey) {
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  const project = process.env.OPENAI_PROJECT_ID;
  if (project) {
    headers['OpenAI-Project'] = project.trim();
  }
  const org = process.env.OPENAI_ORG_ID;
  if (org) {
    headers['OpenAI-Organization'] = org.trim();
  }
  return headers;
}

function parseBody(req) {
  let body = req.body;
  if (typeof body === 'string') {
    body = JSON.parse(body);
  }
  return body;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  let body;
  try {
    body = parseBody(req);
  } catch {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }

  const rawKey = process.env.OPENAI_API_KEY;
  const apiKey = rawKey ? rawKey.trim() : '';
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Chat is not configured yet. Please email temonaupw@gmail.com or book a call on Calendly.',
    });
  }

  const action = body.action;
  const data = body.data || {};

  if (action !== 'chat') {
    return res.status(400).json({
      error:
        'This chat uses a direct completion API. Update the site to the latest version.',
    });
  }

  const incoming = Array.isArray(data.messages) ? data.messages : [];
  const messages = incoming
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim(),
    )
    .slice(-20)
    .map((m) => ({ role: m.role, content: m.content.trim() }));

  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return res.status(400).json({ error: 'Last message must be from the user' });
  }

  const model = (process.env.OPENAI_CHAT_MODEL || 'gpt-4o-mini').trim();

  try {
    const response = await fetch(`${BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: openaiHeaders(apiKey),
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        max_tokens: 800,
        temperature: 0.7,
      }),
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      const detail =
        payload.error?.message ||
        payload.message ||
        `OpenAI error (${response.status})`;
      console.error('OpenAI chat error', response.status, detail);
      return res.status(502).json({ error: detail });
    }

    const reply = payload.choices?.[0]?.message?.content?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'Empty response from AI' });
    }

    return res.status(200).json({ reply });
  } catch (err) {
    console.error('chatbot api error', err);
    return res.status(500).json({
      error: err.message || 'Internal server error',
    });
  }
}