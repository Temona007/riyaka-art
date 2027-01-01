const BASE_URL = 'https://api.openai.com/v1';
const ASSISTANT_ID =
  process.env.OPENAI_ASSISTANT_ID || 'asst_aFu6oqUDW0xmHflIZPgjVuZc';

function headers(apiKey, withBeta = true) {
  const h = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  };
  if (withBeta) {
    h['OpenAI-Beta'] = 'assistants=v2';
  }
  return h;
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

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'Invalid JSON body' });
    }
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({
      error:
        'Chat is not configured yet. Please email temonaupw@gmail.com or book a call on Calendly.',
    });
  }

  const action = body.action;
  const data = body.data || {};

  try {
    switch (action) {
      case 'createThread':
        return res.status(200).json(await createThread(apiKey));
      case 'addMessage':
        return res
          .status(200)
          .json(
            await addMessage(apiKey, data.threadId, data.message, data.role),
          );
      case 'runAssistant':
        return res
          .status(200)
          .json(await runAssistant(apiKey, data.threadId));
      case 'getMessages':
        return res.status(200).json(await getMessages(apiKey, data.threadId));
      case 'checkRunStatus':
        return res
          .status(200)
          .json(await checkRunStatus(apiKey, data.threadId, data.runId));
      default:
        return res.status(400).json({ error: 'Invalid action' });
    }
  } catch (err) {
    console.error('chatbot api error', action, err);
    return res.status(500).json({
      error: err.message || 'Internal server error',
    });
  }
}

async function createThread(apiKey) {
  const response = await fetch(`${BASE_URL}/threads`, {
    method: 'POST',
    headers: headers(apiKey),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Failed to create thread: ${response.status} ${text}`);
  }
  return response.json();
}

async function addMessage(apiKey, threadId, message, role = 'user') {
  const response = await fetch(`${BASE_URL}/threads/${threadId}/messages`, {
    method: 'POST',
    headers: headers(apiKey),
    body: JSON.stringify({ role, content: message }),
  });
  if (!response.ok) {
    throw new Error(`Failed to add message: ${response.statusText}`);
  }
  return response.json();
}

async function runAssistant(apiKey, threadId) {
  const response = await fetch(`${BASE_URL}/threads/${threadId}/runs`, {
    method: 'POST',
    headers: headers(apiKey),
    body: JSON.stringify({ assistant_id: ASSISTANT_ID }),
  });

  if (!response.ok) {
    const text = await response.text();
    if (response.status >= 500) {
      return runDirectChat(apiKey, threadId);
    }
    throw new Error(`Failed to run assistant: ${response.status} ${text}`);
  }

  return response.json();
}

async function runDirectChat(apiKey, threadId) {
  const messagesResponse = await fetch(
    `${BASE_URL}/threads/${threadId}/messages`,
    { headers: headers(apiKey) },
  );
  if (!messagesResponse.ok) {
    throw new Error('Failed to get messages for fallback');
  }

  const messagesData = await messagesResponse.json();
  const lastUserMessage = messagesData.data.find((msg) => msg.role === 'user');
  if (!lastUserMessage) {
    throw new Error('No user message found');
  }

  const userText = lastUserMessage.content[0].text.value;

  const chatResponse = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers: headers(apiKey, false),
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        {
          role: 'system',
          content:
            'You are Art R., a helpful AI assistant for web development and AI services. Be friendly and professional. Help users with questions about AI chatbots, web apps, and WordPress development. Guide them to contact Art for projects at temonaupw@gmail.com or https://calendly.com/temona007/intro-call',
        },
        { role: 'user', content: userText },
      ],
      max_tokens: 500,
      temperature: 0.7,
    }),
  });

  if (!chatResponse.ok) {
    const errorText = await chatResponse.text();
    if (chatResponse.status === 429 && errorText.includes('insufficient_quota')) {
      throw new Error('insufficient_quota');
    }
    throw new Error(`Chat completion failed: ${chatResponse.status}`);
  }

  const chatData = await chatResponse.json();
  const assistantMessage = chatData.choices[0].message.content;

  await fetch(`${BASE_URL}/threads/${threadId}/messages`, {
    method: 'POST',
    headers: headers(apiKey),
    body: JSON.stringify({ role: 'assistant', content: assistantMessage }),
  });

  return {
    id: `fallback_run_${Date.now()}`,
    status: 'completed',
    object: 'thread.run',
    thread_id: threadId,
    assistant_id: 'fallback',
  };
}

async function getMessages(apiKey, threadId) {
  const response = await fetch(`${BASE_URL}/threads/${threadId}/messages`, {
    headers: headers(apiKey),
  });
  if (!response.ok) {
    throw new Error(`Failed to get messages: ${response.statusText}`);
  }
  return response.json();
}

async function checkRunStatus(apiKey, threadId, runId) {
  if (typeof runId === 'string' && runId.startsWith('fallback_run_')) {
    return {
      id: runId,
      status: 'completed',
      object: 'thread.run',
      thread_id: threadId,
    };
  }

  const response = await fetch(
    `${BASE_URL}/threads/${threadId}/runs/${runId}`,
    { headers: headers(apiKey) },
  );
  if (!response.ok) {
    throw new Error(`Failed to check run status: ${response.statusText}`);
  }
  return response.json();
}