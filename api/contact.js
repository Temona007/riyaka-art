export default async function handler(req, res) {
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

  const accessKey = process.env.WEB3FORMS_ACCESS_KEY;
  if (!accessKey) {
    return res.status(503).json({
      error: 'Form service not configured',
      fallback: true,
    });
  }

  try {
    const upstream = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_key: accessKey,
        name,
        email,
        subject: `New project inquiry — ${name} (${projectType})`,
        message: `Project type: ${projectType}\n\n${message}\n\n— ${body.page || 'riyakadev.com'}`,
      }),
    });

    const data = await upstream.json().catch(() => ({}));
    if (data.success) {
      return res.status(200).json({ ok: true });
    }

    return res.status(502).json({
      error: data.message || 'Could not send message. Please email temonaupw@gmail.com.',
    });
  } catch (err) {
    console.error('contact api error', err);
    return res.status(500).json({
      error: 'Could not send message. Please email temonaupw@gmail.com.',
      fallback: true,
    });
  }
}