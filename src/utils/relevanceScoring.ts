export async function scoreKeywordRelevance(
  keyword: string,
  businessContext: string,
  apiKey: string
): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: 'Je beoordeelt de relevantie van zoekwoorden voor een specifieke business. Geef één van deze scores: "Zeer belangrijk", "Belangrijk", "Gemiddeld", "Laag belangrijk", of "Niet belangrijk".'
        }, {
          role: 'user',
          content: `Business: ${businessContext}\n\nZoekwoord: ${keyword}\n\nRelevantie score?`
        }],
        temperature: 0.2,
        max_tokens: 10,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return 'Onbekend';
  } catch (error) {
    console.error('Relevance scoring error:', error);
    return 'Onbekend';
  }
}

async function detectKeywordIntent(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: `Classificeer de zoekintentie. Kies één categorie:

Informationeel
Commercieel onderzoek
Transactioneel
Navigatiegericht
Lokaal
Probleemgericht (symptoom/klacht)
How-to / DIY
Prijs / Kosten
Reviews / Ervaringen
Vergelijking (vs/verschil/beste)
Product-specifiek (merk + product)
Categorie / generiek
Seizoensgebonden / tijdelijk
Inspiratie / ideeën
Educatief / onderzoek / statistieken
Nieuws / trends
Navigatie binnen site (contact, klantenservice)

Antwoord met alleen de categorie naam.`
        }, {
          role: 'user',
          content: `Zoekwoord: ${keyword}`
        }],
        temperature: 0.1,
        max_tokens: 15,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return '';
  } catch (error) {
    console.error('Intent detection error:', error);
    return '';
  }
}

export async function detectKeywordIntents(
  keywords: string[],
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(kw => detectKeywordIntent(kw, apiKey))
    );
    results.push(...batchResults);

    if (onProgress) {
      onProgress(Math.min(i + batchSize, keywords.length), keywords.length);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return results;
}

async function detectQueryClass(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: `Classificeer de query volgens Google's rq_semantic_query_class. Kies één:

SHORT_FACT - korte feitelijke vraag met specifiek antwoord
OTHER - algemene vraag zonder specifieke categorie
COMPARISON - vergelijkingen tussen twee dingen
CONSEQUENCE - wat gebeurt er als/gevolgen
REASON - waarom/reden vragen
DEFINITION - wat is/definitie vragen
INSTRUCTION - hoe te/instructies/beste manier
BOOL - ja/nee vraag (kan ik/is het mogelijk)

Antwoord met alleen de categorie naam.`
        }, {
          role: 'user',
          content: `Query: ${keyword}`
        }],
        temperature: 0.1,
        max_tokens: 10,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return '';
  } catch (error) {
    console.error('Query class detection error:', error);
    return '';
  }
}

export async function detectQueryClasses(
  keywords: string[],
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(kw => detectQueryClass(kw, apiKey))
    );
    results.push(...batchResults);

    if (onProgress) {
      onProgress(Math.min(i + batchSize, keywords.length), keywords.length);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return results;
}

async function detectBrandInQuery(keyword: string, apiKey: string): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [{
          role: 'system',
          content: 'Bepaal of deze query een merknaam bevat. Antwoord alleen met "Ja" of "Nee".'
        }, {
          role: 'user',
          content: `Query: ${keyword}`
        }],
        temperature: 0.1,
        max_tokens: 3,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return data.choices[0].message.content.trim();
    }
    return '';
  } catch (error) {
    console.error('Brand detection error:', error);
    return '';
  }
}

export async function detectBrandsInQueries(
  keywords: string[],
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(kw => detectBrandInQuery(kw, apiKey))
    );
    results.push(...batchResults);

    if (onProgress) {
      onProgress(Math.min(i + batchSize, keywords.length), keywords.length);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return results;
}

export async function scoreKeywordsRelevance(
  keywords: string[],
  businessContext: string,
  apiKey: string,
  onProgress?: (current: number, total: number) => void
): Promise<string[]> {
  const batchSize = 10;
  const results: string[] = [];

  for (let i = 0; i < keywords.length; i += batchSize) {
    const batch = keywords.slice(i, i + batchSize);
    const batchResults = await Promise.all(
      batch.map(kw => scoreKeywordRelevance(kw, businessContext, apiKey))
    );
    results.push(...batchResults);

    if (onProgress) {
      onProgress(Math.min(i + batchSize, keywords.length), keywords.length);
    }

    if (i + batchSize < keywords.length) {
      await new Promise(resolve => setTimeout(resolve, 500));
    }
  }

  return results;
}