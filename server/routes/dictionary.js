import { Router } from 'express';

const router = Router();
const cache = new Map();

router.get('/:word', async (req, res) => {
  try {
    const word = req.params.word.toLowerCase().trim();
    if (!word || word.length > 40) {
      return res.status(400).json({ error: 'Invalid word' });
    }

    if (cache.has(word)) {
      return res.json(cache.get(word));
    }

    const response = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal: AbortSignal.timeout(6000) }
    );

    if (!response.ok) {
      return res.status(404).json({ error: 'Word not found' });
    }

    const data = await response.json();
    // Keep only the useful bits
    const simplified = data.map(entry => ({
      word: entry.word,
      phonetic: entry.phonetic,
      phonetics: entry.phonetics,
      meanings: entry.meanings?.map(m => ({
        partOfSpeech: m.partOfSpeech,
        definitions: m.definitions?.slice(0, 3).map(d => ({
          definition: d.definition,
          example: d.example,
          synonyms: d.synonyms?.slice(0, 5)
        }))
      }))
    }));

    cache.set(word, simplified);
    // Simple cache eviction
    if (cache.size > 500) {
      const first = cache.keys().next().value;
      cache.delete(first);
    }

    res.json(simplified);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Dictionary lookup failed' });
  }
});

export default router;
