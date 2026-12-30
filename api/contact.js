export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', 'https://riyakadev.com');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    return res.status(204).end();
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

  const name = (body.name || '').trim();
  const email = (body.email || '').trim();
  const projectType = (body.projectType || '').trim();
  const message = (body.message || '').trim();
  const honeypot = (body['bot-field'] || '').trim();

  if (honeypot) {
    return res.status(200).json({ ok: true });
  }

  if (!name || !email || !projectType || !message) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const emailPayload = {
    name,
    email,
    _replyto: email,
    _subject: `New project inquiry — ${name} (${projectType})`,
    _captcha: 'false',
    message: `Project type: ${projectType}\n\n${message}\n\n— Sent from ${body.page || 'riyakadev.com contact form'}`,
  };

  try {
    const upstream = await fetch('https://formsubmit.co/ajax/temonaupw@gmail.com', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://riyakadev.com',
        Referer: 'https://riyakadev.com/',
      },
      body: JSON.stringify(emailPayload),
    });

    const data = await upstream.json().catch(() => ({}));
    const success = data.success === true || data.success === 'true';

    if (success) {
      return res.status(200).json({ ok: true });
    }

    const activationNeeded =
      typeof data.message === 'string' &&
      data.message.toLowerCase().includes('activation');

    return res.status(activationNeeded ? 503 : 502).json({
      error: data.message || 'Could not send message. Please email temonaupw@gmail.com directly.',
      activationNeeded,
    });
  } catch (err) {
    console.error('contact api error', err);
    return res.status(500).json({
      error: 'Could not send message. Please email temonaupw@gmail.com directly.',
    });
  }
}