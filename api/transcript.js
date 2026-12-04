module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST.' });
  }

  const id = req.body && req.body.id;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id)) {
    return res.status(400).json({ error: 'Invalid YouTube video ID.' });
  }

  const key = process.env.SUPADATA_API_KEY;
  if (!key) {
    return res.status(503).json({ error: 'Caption service is not configured.' });
  }

  const endpoint = new URL('https://api.supadata.ai/v1/transcript');
  endpoint.search = new URLSearchParams({
    url: 'https://www.youtube.com/watch?v=' + id,
    mode: 'native',
    text: 'true'
  }).toString();

  try {
    const upstream = await fetch(endpoint, {
      headers: { 'x-api-key': key },
      signal: AbortSignal.timeout(10000)
    });
    if (upstream.status === 202) {
      return res.status(503).json({ error: 'Captions aren’t ready. Try again later.' });
    }
    if (upstream.status === 404 || upstream.status === 422) {
      return res.status(404).json({ error: 'No existing captions were returned for this video.' });
    }
    if (!upstream.ok) {
      return res.status(502).json({ error: 'Caption service returned HTTP ' + upstream.status + '.' });
    }
    const data = await upstream.json();
    if (typeof data.content !== 'string' || !data.content.trim()) {
      return res.status(404).json({ error: 'No caption text was returned.' });
    }
    return res.status(200).json({ text: data.content.slice(0, 100000) });
  } catch {
    return res.status(502).json({ error: 'Could not reach the caption service.' });
  }
};
